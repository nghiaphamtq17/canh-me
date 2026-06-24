class ParsedTrip {
  const ParsedTrip({
    required this.rawText,
    required this.from,
    required this.to,
    required this.price,
    required this.phone,
    required this.carType,
    required this.time,
  });

  final String rawText;
  final String? from;
  final String? to;
  final String? price;
  final String? phone;
  final String? carType;
  final DateTime? time;
}
