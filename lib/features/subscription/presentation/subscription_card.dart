import 'package:flutter/material.dart';

class SubscriptionCard extends StatelessWidget {
  const SubscriptionCard({super.key});

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Gói Pro', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 10),
            const Text(
                'Đã sẵn khung để nối backend cho các gói free, pro_monthly, pro_yearly.'),
          ],
        ),
      ),
    );
  }
}
