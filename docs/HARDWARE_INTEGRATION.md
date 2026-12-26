# Future Hardware Integration Overview (ESP32 + GPS + LoRa)

> **Important:** The current FuelRescue AI release is a **software-only prototype**. Browser software alone does **not** establish LoRa radio connectivity. All devices, gateways, RSSI/SNR values, and packets in the app are software-simulated.

## Recommended Supervised Lab Hardware Stack

| Component | Example Module | Role |
| --- | --- | --- |
| Microcontroller | ESP32-WROOM / Heltec WiFi LoRa 32 V3 | Reads SOS button, parses GPS, builds compact frame |
| GNSS Receiver | NEO-6M / NEO-M8N (UART) | Provides latitude/longitude fix outdoors |
| Radio Transceiver | SX1278 (433 MHz) or SX1262 (865–867 MHz) | Low-power long-range off-grid uplink/ACK |
| Power | 18650 Li-Ion + TP4056 / Solar MPPT | Portable beacon or highway relay power |
| Gateway Backhaul | ESP32 / Raspberry Pi + 4G LTE / Fiber | Bridges LoRa frames to `POST /api/hardware/ingest` |

## Regulatory & Safety Compliance Note

Before conducting **any** outdoor RF transmission test in India:
- Confirm permitted license-exempt ISM frequency bands and transmit power limits.
- Perform testing only under institutional/faculty supervision.
- Do not connect the prototype to real emergency numbers or live fuel delivery services.

## Ingestion API Contract

Endpoint: `POST /api/hardware/ingest` (disabled by default; returns `503 Service Unavailable` unless `ALLOW_LIVE_HARDWARE_INGEST=true`).

Header:
```http
X-Gateway-Api-Key: <configured HARDWARE_INGEST_API_KEY>
Content-Type: application/json
```

Sample JSON Payload:
```json
{
  "device_code": "FR-NODE-101",
  "gateway_code": "GW-BHG-01",
  "gps_lat": 17.5146,
  "gps_lng": 78.888,
  "battery_pct": 87,
  "rssi_dbm": -78,
  "snr_db": 6.5,
  "category_code": "fuel_delivery",
  "payload_seq": 42,
  "raw_metadata": { "sf": 7, "bw_khz": 125 }
}
```
