import {
  endConnection,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  type EventSubscription,
  type Product,
  type Purchase,
  type PurchaseError,
} from 'react-native-iap';

export type IapProductMap = Record<string, Product>;

let initialized = false;

export async function connectIap() {
  if (initialized) return true;
  const ok = await initConnection();
  initialized = ok;
  return ok;
}

export async function disconnectIap() {
  if (!initialized) return;
  initialized = false;
  await endConnection().catch(() => undefined);
}

export async function loadIapProducts(productIds: string[]) {
  const skus = [...new Set(productIds.filter(Boolean))];
  if (!skus.length) return {};
  await connectIap();
  const products = await fetchProducts({skus, type: 'in-app'});
  return (products || []).filter((product): product is Product => product.type === 'in-app').reduce<IapProductMap>((map, product) => {
    map[product.id] = product;
    return map;
  }, {});
}

export async function startIapPurchase(productId: string, accountId: string) {
  await connectIap();
  return requestPurchase({
    request: {
      apple: {
        andDangerouslyFinishTransactionAutomatically: false,
        sku: productId,
      },
      google: {
        obfuscatedAccountId: accountId,
        skus: [productId],
      },
    },
    type: 'in-app',
  });
}

export function listenForIapPurchases(
  onPurchase: (purchase: Purchase) => void,
  onError: (error: PurchaseError) => void,
) {
  const subscriptions: EventSubscription[] = [
    purchaseUpdatedListener(onPurchase),
    purchaseErrorListener(onError),
  ];
  return () => subscriptions.forEach(subscription => subscription.remove());
}

export async function finishIapPurchase(purchase: Purchase, isConsumable = false) {
  await finishTransaction({purchase, isConsumable});
}

export async function restoreIapPurchases() {
  await connectIap();
  return getAvailablePurchases();
}

export function getIapDisplayPrice(product?: Product) {
  return product?.displayPrice || '';
}
