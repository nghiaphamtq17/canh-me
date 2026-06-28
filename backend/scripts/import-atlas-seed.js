const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

function reviveExtendedJson(value) {
  if (Array.isArray(value)) return value.map(reviveExtendedJson);
  if (value && typeof value === 'object') {
    if (typeof value.$oid === 'string') return new mongoose.Types.ObjectId(value.$oid);
    if (typeof value.$date === 'string') return new Date(value.$date);
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, reviveExtendedJson(item)]),
    );
  }
  return value;
}

function readJson(fileName) {
  const filePath = path.join(__dirname, '..', 'atlas-import', fileName);
  return reviveExtendedJson(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

async function upsertMany(collectionName, docs, upsertKeys) {
  const collection = mongoose.connection.collection(collectionName);
  if (docs.length === 0) {
    console.log(`${collectionName}: skipped empty file`);
    return;
  }
  for (const doc of docs) {
    const filter = Object.fromEntries(upsertKeys.map(key => [key, doc[key]]));
    await collection.updateOne(filter, {$set: doc}, {upsert: true});
  }
  console.log(`${collectionName}: upserted ${docs.length}`);
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Missing MONGODB_URI');

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 20000,
  });

  await upsertMany('users', readJson('users.json'), ['_id']);
  await upsertMany('usersettings', readJson('usersettings.json'), ['userId']);
  await upsertMany('zalogroups', readJson('zalogroups.json'), ['_id']);

  const [users, settings, groups] = await Promise.all([
    mongoose.connection.collection('users').countDocuments(),
    mongoose.connection.collection('usersettings').countDocuments(),
    mongoose.connection.collection('zalogroups').countDocuments(),
  ]);
  console.log(`done: users=${users}, usersettings=${settings}, zalogroups=${groups}`);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
