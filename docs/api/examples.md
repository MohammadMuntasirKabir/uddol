# Uddol API — curl walkthroughs (mock)

Every command in this file was executed against the running mock at
`http://127.0.0.1:8000` on **2026-12-30 (UTC)**. Outputs shown are **SAMPLE**
from that run: IDs, timestamps, PNRs, prices and tokens differ on every run.
All emails use `@example.com`, all names/numbers/passports are synthetic, and
no bearer token is printed or stored in this document.

**Assumptions**

- `FLYBOOKING_MODE=mock` on the server (the current development instance;
  `/api/health` confirms `{"mode":"mock"}`).
- `curl` and `jq` are installed; commands run in bash.
- The mock OTP is **`1234`**.
- A full run registers one throwaway account. Rate limits are active on the
  current server: repeated runs within an hour can return `429` (see
  [`README.md`](README.md#rate-limits)). Use a fresh `EMAIL` for each run.

## 0. Variables

```bash
BASE=http://127.0.0.1:8000
EMAIL="docs.walkthrough.$(date +%s)@example.com"
PASSWORD='WalkthroughPass9x'
```

## 1. Health and capability meta

```bash
curl -s "$BASE/api/health" | jq .
```

```json
{
  "status": true,
  "status_code": 200,
  "message": "OK",
  "data": { "mode": "mock" }
}
```

```bash
curl -s "$BASE/api/meta" | jq '{mode: .data.mode, registrationOpen: .data.capabilities.registrationOpen, twoFactor: .data.capabilities.twoFactor}'
```

```json
{
  "mode": "mock",
  "registrationOpen": true,
  "twoFactor": false
}
```

## 2. Agency signup

The body is built with `jq` so the shell variables stay quoted correctly.
Every field except `termsAccepted`/`termsVersion` is required.

```bash
REGISTER=$(jq -n --arg email "$EMAIL" --arg password "$PASSWORD" '{
  email: $email,
  mobile: "1712345678",
  companyName: "Sample Travels",
  password: $password,
  tradeLicenseNumber: "TL-0000",
  civilAviationLicenseNumber: "CA-0000",
  NID_Number: "0000000000",
  passportNumber: "XX0000000",
  division: "DHAKA",
  district: "DHAKA",
  zone: "DHAKA",
  title: "MR",
  firstName: "Sample",
  lastName: "Traveler",
  address: "DHAKA-1212",
  zip: "1212",
  termsAccepted: true,
  termsVersion: "2026-01"
}')

curl -s -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "$REGISTER" | jq '{status, status_code, message}'
```

SAMPLE output (mock only — the OTP is always `1234`):

```json
{
  "status": true,
  "status_code": 200,
  "message": "OTP sent to your email. (demo mode: use 1234)"
}
```

### 2b. Individual account variant (alternative to sections 2–4)

If you want an **individual** account instead of an agency account, replace
sections 2–4 with this. It uses the same OTP (`1234`) and returns the same
session shape; `user.accountType` is `"individual"` and company/title fields
are null. Continue at section 5 with the new `$TOKEN`.

```bash
EMAIL="docs.individual.$(date +%s)@example.com"

INDIVIDUAL=$(jq -n --arg email "$EMAIL" --arg password "$PASSWORD" '{
  firstName: "Sample", lastName: "Individual",
  email: $email, mobile: "1712345678", password: $password,
  termsAccepted: true, termsVersion: "2026-01"
}')

curl -s -X POST "$BASE/api/auth/register/individual" \
  -H 'Content-Type: application/json' -d "$INDIVIDUAL" | jq .

curl -s -X POST "$BASE/api/auth/verify-otp" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"otp\":\"1234\"}" | jq '{status, message, data}'

curl -s -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
  -o /tmp/uddol-login.json

jq '{status, message, accountType: .data.user.accountType,
     user: .data.user, access_token: "***", refresh_token: "***"}' /tmp/uddol-login.json
TOKEN=$(jq -r '.data.access_token' /tmp/uddol-login.json)
```

SAMPLE output (observed; tokens redacted):

```json
{
  "status": true,
  "status_code": 200,
  "message": "OTP sent to your email. (demo mode: use 1234)",
  "data": { "email": "docs.individual.1798660867@example.com", "otpRequired": true }
}
```

```json
{
  "status": true,
  "message": "OTP Verification successfull. Please check your mail for login information.",
  "data": { "verified": true, "email": "docs.individual.1798660867@example.com" }
}
```

```json
{
  "status": true,
  "message": "Login successful.",
  "accountType": "individual",
  "user": {
    "email": "docs.individual.1798660867@example.com",
    "title": null,
    "firstName": "Sample",
    "lastName": "Individual",
    "companyName": null,
    "mobile": "1712345678",
    "accountType": "individual",
    "createdAt": "2026-12-30T20:01:07.978576Z"
  },
  "access_token": "***",
  "refresh_token": "***"
}
```

## 3. Verify the OTP

```bash
curl -s -X POST "$BASE/api/auth/verify-otp" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"otp\":\"1234\"}" | jq .
```

SAMPLE output:

```json
{
  "status": true,
  "status_code": 200,
  "message": "OTP Verification successfull. Please check your mail for login information.",
  "data": {
    "verified": true,
    "email": "docs.walkthrough.1798660438@example.com"
  }
}
```

## 4. Login and capture the bearer token

```bash
curl -s -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
  -o /tmp/uddol-login.json

# Show a redacted summary; never print or commit the real token.
jq '{status, message, token_type: .data.token_type, expires_at: .data.expires_at,
     access_token: "***", refresh_token: "***", user: .data.user}' /tmp/uddol-login.json

TOKEN=$(jq -r '.data.access_token' /tmp/uddol-login.json)
echo "token prefix: ${TOKEN:0:5}… (not printed in full)"
```

SAMPLE output:

```json
{
  "status": true,
  "message": "Login successful.",
  "token_type": "bearer",
  "expires_at": "2026-12-30T20:53:58.742080Z",
  "access_token": "***",
  "refresh_token": "***",
  "user": {
    "email": "docs.walkthrough.1798660438@example.com",
    "title": "MR",
    "firstName": "Sample",
    "lastName": "Traveler",
    "companyName": "Sample Travels",
    "mobile": "1712345678",
    "accountType": "agency",
    "address": "DHAKA-1212",
    "createdAt": "2026-12-30T19:53:58.731173Z"
  }
}
```

The token prefix is `demo_`; access tokens last 1 hour. Every protected command
below repeats `-H "Authorization: Bearer $TOKEN"`.

```bash
curl -s "$BASE/api/auth/session" -H "Authorization: Bearer $TOKEN" \
  | jq '{email: .data.user.email, expiresAt: .data.expiresAt}'
```

```json
{
  "email": "docs.walkthrough.1798660438@example.com",
  "expiresAt": "2026-12-30T20:53:58.742074Z"
}
```

## 5. Create a round-trip search session

```bash
SEARCH=$(jq -n '{
  tripType: "round_trip",
  from: "DAC", to: "DXB",
  depart: "2027-01-20", return: "2027-01-27",
  adults: 1, children: 0, infants: 0,
  cabin: "economy", fareType: "regular"
}')

curl -s -X POST "$BASE/api/flights/search/sessions" \
  -H 'Content-Type: application/json' -d "$SEARCH" \
  -o /tmp/uddol-search-create.json

jq '{status, searchId: .data.searchId, statusText: .data.status,
     progress: .data.progress, expiresAt: .data.expiresAt}' /tmp/uddol-search-create.json
SEARCH_ID=$(jq -r '.data.searchId' /tmp/uddol-search-create.json)
```

SAMPLE output:

```json
{
  "status": true,
  "searchId": "ac4127dfdb6141da8c5895f2e997339d",
  "statusText": "complete",
  "progress": 100,
  "expiresAt": "2026-12-30T20:08:58Z"
}
```

The session expires 15 minutes after creation. Fetch a page of results and
capture the first outbound/return itinerary and fare IDs:

```bash
curl -s "$BASE/api/flights/search/sessions/$SEARCH_ID?limit=2&sortBy=cheapest" \
  -o /tmp/uddol-search.json

jq '{searchId: .data.searchId, totalCount: .data.totalCount,
     outbound: [.data.itineraries[] | {id, fare: .fareName, total: .totalPrice.amount, fareId: .fareFamilies[0].fareId}],
     returns:  [.data.return_itineraries[] | {id, fare: .fareName, total: .totalPrice.amount, fareId: .fareFamilies[0].fareId}]}' \
  /tmp/uddol-search.json

ITINERARY_ID=$(jq -r '.data.itineraries[0].id' /tmp/uddol-search.json)
FARE_ID=$(jq -r '.data.itineraries[0].fareFamilies[0].fareId' /tmp/uddol-search.json)
RETURN_ITINERARY_ID=$(jq -r '.data.return_itineraries[0].id' /tmp/uddol-search.json)
RETURN_FARE_ID=$(jq -r '.data.return_itineraries[0].fareFamilies[0].fareId' /tmp/uddol-search.json)
```

SAMPLE output (abridged: the run returned 8 return itineraries):

```json
{
  "searchId": "ac4127dfdb6141da8c5895f2e997339d",
  "totalCount": 20,
  "outbound": [
    { "id": "bs620-DACDXB2", "fare": "Saver", "total": 49740, "fareId": "bs620-DACDXB2-saver" },
    { "id": "bg460-DACDXB4", "fare": "Saver", "total": 52010, "fareId": "bg460-DACDXB4-saver" }
  ],
  "returns": [
    { "id": "bg208-DXBDAC0", "fare": "Saver", "total": 47940, "fareId": "bg208-DXBDAC0-saver" },
    { "id": "bs343-DXBDAC4", "fare": "Saver", "total": 52320, "fareId": "bs343-DXBDAC4-saver" }
  ]
}
```

Captured IDs (SAMPLE): `ITINERARY_ID=bs620-DACDXB2`,
`FARE_ID=bs620-DACDXB2-saver`, `RETURN_ITINERARY_ID=bg208-DXBDAC0`,
`RETURN_FARE_ID=bg208-DXBDAC0-saver`. Itinerary IDs are generated from the
airline/route/date and can change per date and paging, so always capture them
from the response instead of hard-coding.

## 6. Itinerary fares, fare rules and revalidation

### Fares for the chosen itinerary

```bash
curl -s "$BASE/api/flights/search/sessions/$SEARCH_ID/itineraries/$ITINERARY_ID/fares" \
  | jq '{itineraryId: .data.itineraryId,
         families: [.data.fareFamilies[] | {fareId, fareName, total: .totalPrice.amount, refundable, checkedKg: .baggage.checkedKg}]}'
```

SAMPLE output:

```json
{
  "itineraryId": "bs620-DACDXB2",
  "families": [
    { "fareId": "bs620-DACDXB2-saver", "fareName": "Saver", "total": 49740, "refundable": false, "checkedKg": 30 },
    { "fareId": "bs620-DACDXB2-smart", "fareName": "Smart", "total": 57760, "refundable": false, "checkedKg": 35 },
    { "fareId": "bs620-DACDXB2-flex", "fareName": "Flex", "total": 66850, "refundable": true, "checkedKg": 35 },
    { "fareId": "bs620-DACDXB2-premium-flex", "fareName": "Premium Flex", "total": 79160, "refundable": true, "checkedKg": 40 }
  ]
}
```

### Rules for `$FARE_ID`

```bash
curl -s "$BASE/api/flights/search/sessions/$SEARCH_ID/fares/$FARE_ID/rules" \
  | jq '{fareId: .data.fareId, refundable: .data.refundable, changeable: .data.changeable,
         baggageEntries: (.data.baggage | length), penalties: (.data.penalties | length),
         breakdown: .data.breakdown}'
```

SAMPLE output:

```json
{
  "fareId": "bs620-DACDXB2-saver",
  "refundable": false,
  "changeable": false,
  "baggageEntries": 6,
  "penalties": 6,
  "breakdown": [
    { "paxType": "ADT", "base": 42280, "tax": 7460, "total": 49740, "count": 1 },
    { "paxType": "CHD", "base": 0, "tax": 0, "total": 0, "count": 0 },
    { "paxType": "INF", "base": 0, "tax": 0, "total": 0, "count": 0 }
  ]
}
```

### Revalidate with a deliberately stale expected total

```bash
curl -s -X POST "$BASE/api/flights/search/sessions/$SEARCH_ID/fares/$FARE_ID/revalidate" \
  -H 'Content-Type: application/json' \
  -d '{"expectedTotal":{"amount":1,"currency":"BDT"}}' \
  | jq '{status, fareId: .data.fareId, total: .data.totalPrice, changed: .data.changed}'
```

SAMPLE output:

```json
{
  "status": true,
  "fareId": "bs620-DACDXB2-saver",
  "total": { "amount": 49740, "currency": "BDT" },
  "changed": true
}
```

`changed: true` only signals that the caller's expected total differs from the
current total; it is not an error and the request returns `200`.

## 7. Create the round-trip booking

```bash
CONTACT=$(jq -n --arg email "$EMAIL" '{email: $email, mobile: "1712345678"}')

BOOKING_BODY=$(jq -n \
  --arg searchId "$SEARCH_ID" \
  --arg itineraryId "$ITINERARY_ID" \
  --arg fareId "$FARE_ID" \
  --arg returnItineraryId "$RETURN_ITINERARY_ID" \
  --arg returnFareId "$RETURN_FARE_ID" \
  --argjson contact "$CONTACT" \
  --arg key "docs-walkthrough-$SEARCH_ID" \
  '{searchId: $searchId, itineraryId: $itineraryId, fareId: $fareId,
    returnItineraryId: $returnItineraryId, returnFareId: $returnFareId,
    contact: $contact, idempotencyKey: $key}')

curl -s -X POST "$BASE/api/bookings" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "$BOOKING_BODY" -o /tmp/uddol-booking.json

jq '{status, bookingId: .data.bookingId, state: .data.status,
     total: .data.price.total, currency: .data.price.currency,
     holdExpiresAt: .data.holdExpiresAt, returnFareId: .data.returnFareId}' \
  /tmp/uddol-booking.json

BOOKING_ID=$(jq -r '.data.bookingId' /tmp/uddol-booking.json)
```

SAMPLE output:

```json
{
  "status": true,
  "bookingId": "bkg_6fc72468d1323489",
  "state": "DRAFT",
  "total": 97680,
  "currency": "BDT",
  "holdExpiresAt": "2026-12-30T20:24:21.111538+00:00",
  "returnFareId": "bg208-DXBDAC0-saver"
}
```

The booking is a `DRAFT` with a 30-minute hold. `total` is the sum of the
outbound and return fares (49740 + 47940). Contact and `idempotencyKey` are
optional.

## 8. Add the passenger

The search had one adult, so supply exactly one adult passenger.

```bash
PAX=$(jq -n '{passengers: [{
  type: "adult", title: "MR",
  firstName: "Sample", lastName: "Traveller",
  gender: "M", dateOfBirth: "1990-01-01", nationality: "BD",
  mobile: "1712345678",
  passport: {number: "XX0000000", expiry: "2030-01-01", country: "BD"}
}]}')

curl -s -X POST "$BASE/api/bookings/$BOOKING_ID/passengers" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "$PAX" | jq '{passengers: (.data.passengers | length), price: .data.price}'
```

SAMPLE output:

```json
{
  "passengers": 1,
  "price": {
    "base": 97680, "tax": 0, "addOns": 0, "fees": 0, "discount": 0,
    "total": 97680, "currency": "BDT"
  }
}
```

A count/type mismatch returns `422 VALIDATION_FAILED` with a message such as
`"Passenger count must match the search (1 traveller)."`.

## 9. Add-ons

```bash
curl -s "$BASE/api/bookings/$BOOKING_ID/add-ons" -H "Authorization: Bearer $TOKEN" \
  | jq '{currency: .data.currency, items: [.data.items[] | {code, price}]}'
```

```json
{
  "currency": "BDT",
  "items": [
    { "code": "extra_baggage", "price": 1200 },
    { "code": "meal", "price": 450 },
    { "code": "seat", "price": 350 },
    { "code": "insurance", "price": 700 }
  ]
}
```

```bash
ADDONS='{"selections":[
  {"code":"extra_baggage","passengerIndex":0},
  {"code":"meal","passengerIndex":0},
  {"code":"seat","passengerIndex":0},
  {"code":"insurance","passengerIndex":0}
]}'

curl -s -X PUT "$BASE/api/bookings/$BOOKING_ID/add-ons" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "$ADDONS" \
  | jq '{codes: [.data.addOns[].code], price: .data.price}'
```

SAMPLE output:

```json
{
  "codes": ["extra_baggage", "meal", "seat", "insurance"],
  "price": {
    "base": 97680, "tax": 0, "addOns": 2700, "fees": 0, "discount": 0,
    "total": 100380, "currency": "BDT"
  }
}
```

## 10. Payment

```bash
curl -s -X POST "$BASE/api/bookings/$BOOKING_ID/payment" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"method":"card"}' -o /tmp/uddol-payment.json

jq '{status, payment: .data.payment, bookingStatus: .data.booking.status,
     pnr: .data.booking.confirmation.pnr, total: .data.booking.price.total}' \
  /tmp/uddol-payment.json
```

SAMPLE output:

```json
{
  "status": true,
  "payment": {
    "paymentId": "pay_9bd167d216ca",
    "bookingId": "bkg_6fc72468d1323489",
    "status": "PAID",
    "method": "card",
    "amount": 100380,
    "currency": "BDT",
    "expiresAt": "2026-12-30T20:09:21.136139+00:00"
  },
  "bookingStatus": "CONFIRMED",
  "pnr": "UDM4F5S5",
  "total": 100380
}
```

```bash
curl -s "$BASE/api/bookings/$BOOKING_ID/payment" -H "Authorization: Bearer $TOKEN" \
  | jq '.data | {paymentId, status, method, amount, currency}'
```

```json
{
  "paymentId": "pay_9bd167d216ca",
  "status": "PAID",
  "method": "card",
  "amount": 100380,
  "currency": "BDT"
}
```

## 11. Confirmation

```bash
curl -s "$BASE/api/bookings/$BOOKING_ID/confirmation" -H "Authorization: Bearer $TOKEN" \
  | jq '{pnr: .data.pnr, invoice: .data.invoice, passengers: (.data.passengers | length),
         baggage: (.data.baggage | length), hasReturn: (.data | has("returnItinerary"))}'
```

SAMPLE output:

```json
{
  "pnr": "UDM4F5S5",
  "invoice": {
    "id": "inv_21e5a29dc77d",
    "number": "UD-INV-20261230-3483",
    "issuedAt": "2026-12-30T19:54:21.136139+00:00",
    "total": 100380,
    "currency": "BDT"
  },
  "passengers": 1,
  "baggage": 0,
  "hasReturn": true
}
```

`baggage` is an empty list in the mock confirmation; the baggage allowance is
in `itinerary`/fare rules. `returnItinerary` is present for round trips.

## 12. Account, bookings and saved travellers

```bash
curl -s "$BASE/api/account" -H "Authorization: Bearer $TOKEN" | jq '.data'
```

SAMPLE output:

```json
{
  "user": {
    "email": "docs.walkthrough.1798660438@example.com",
    "title": "MR",
    "firstName": "Sample",
    "lastName": "Traveler",
    "companyName": "Sample Travels",
    "accountType": "agency"
  },
  "mobile": "1712345678",
  "address": "DHAKA-1212",
  "createdAt": "2026-12-30T19:53:58.731173Z"
}
```

```bash
curl -s "$BASE/api/account/bookings" -H "Authorization: Bearer $TOKEN" \
  | jq '{total: .data.total, bookings: [.data.bookings[] | {bookingId, pnr, status, total}]}'
```

```json
{
  "total": 1,
  "bookings": [
    {
      "bookingId": "bkg_6fc72468d1323489",
      "pnr": "UDM4F5S5",
      "status": "CONFIRMED",
      "total": { "amount": 100380, "currency": "BDT" }
    }
  ]
}
```

```bash
TRAVELLER=$(jq -n '{type: "adult", title: "MR", firstName: "Sample", lastName: "Traveller",
  gender: "M", dateOfBirth: "1990-01-01", nationality: "BD", mobile: "1712345678"}')

curl -s -X POST "$BASE/api/account/travellers" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "$TRAVELLER" -o /tmp/uddol-traveller.json

jq '.data | {travellerId, firstName, lastName, dateOfBirth}' /tmp/uddol-traveller.json
TRAVELLER_ID=$(jq -r '.data.travellerId' /tmp/uddol-traveller.json)

curl -s "$BASE/api/account/travellers" -H "Authorization: Bearer $TOKEN" \
  | jq '{count: (.data.travellers | length)}'

curl -s -X DELETE "$BASE/api/account/travellers/$TRAVELLER_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '{status, message}'
```

SAMPLE output:

```json
{
  "travellerId": "trv_68c9f6fce4560ae2",
  "firstName": "Sample",
  "lastName": "Traveller",
  "dateOfBirth": "1990-01-01"
}
{ "count": 1 }
{ "status": true, "message": "OK" }
```

## 13. Calendar

```bash
curl -s "$BASE/api/flights/calendar?from=DAC&to=DXB&departStart=2027-01-20&departEnd=2027-01-22&tripType=round_trip&returnNights=7&adults=1" \
  | jq '{from: .data.from, to: .data.to, days: .data.days}'
```

SAMPLE output:

```json
{
  "from": "DAC",
  "to": "DXB",
  "days": [
    { "date": "2027-01-20", "minTotal": 97680, "available": true },
    { "date": "2027-01-21", "minTotal": 98790, "available": true },
    { "date": "2027-01-22", "minTotal": 100080, "available": true }
  ]
}
```

The window is limited to 62 days; `returnNights=7` is used only for
`tripType=round_trip`.

## 14. Catalog

```bash
curl -s "$BASE/api/catalog/airports?q=DAC" \
  | jq '.data.airports[0] | {code, city, name}'

curl -s "$BASE/api/catalog/airlines" \
  | jq '{count: (.data.airlines | length), first: .data.airlines[0]}'
```

```json
{ "code": "DAC", "city": "Dhaka", "name": "Hazrat Shahjalal International Airport" }
{ "count": 20, "first": { "code": "BG", "name": "Biman Bangladesh Airlines", "color": "#1F6F4A" } }
```

### Versioned snapshot with ETag / 304

```bash
curl -s "$BASE/api/catalog/airports/snapshot" \
  -D /tmp/uddol-snapshot.headers -o /tmp/uddol-snapshot.json

jq '{version: .data.version, count: (.data.airports | length)}' /tmp/uddol-snapshot.json
ETAG=$(grep -i '^etag:' /tmp/uddol-snapshot.headers | awk '{print $2}' | tr -d '\r')
echo "ETag: $ETAG"

curl -s -o /dev/null -w 'conditional GET status: %{http_code}\n' \
  -H "If-None-Match: $ETAG" "$BASE/api/catalog/airports/snapshot"
```

SAMPLE output:

```json
{ "version": "2026-12-30.1", "count": 255 }
```

```text
ETag: "uddol-catalog-2026-12-30.1-c0d5f19fbdfd"
conditional GET status: 304
```

Other catalog reads (`/api/catalog/cities`, `/api/catalog/countries`,
`/api/catalog/geo/countries`, `/api/catalog/geo/cities`,
`/api/catalog/airports/DAC`) use the same envelope; see
[`endpoints.md`](endpoints.md#catalog).

## 15. Hotels, tours and visa

```bash
curl -s "$BASE/api/hotels?city=Cox%27s%20Bazar&guests=2&checkIn=2027-02-01&checkOut=2027-02-04&limit=2" \
  | jq '{total: .data.total, items: [.data.items[] | {id, title, rating, priceFrom}]}'

curl -s "$BASE/api/hotels/hotel-sagar-nirmal-bay" \
  | jq '{id: .data.id, rooms: (.data.rooms | length), policies: .data.policies}'
```

SAMPLE output:

```json
{
  "total": 4,
  "items": [
    { "id": "hotel-sagar-nirmal-bay", "title": "Sagar Nirmal Bay Resort", "rating": 4.7, "priceFrom": { "amount": 4900, "currency": "BDT" } },
    { "id": "hotel-kolatoli-seabreeze", "title": "Kolatoli Seabreeze Suites", "rating": 4.5, "priceFrom": { "amount": 5600, "currency": "BDT" } }
  ]
}
```

```json
{
  "id": "hotel-sagar-nirmal-bay",
  "rooms": 3,
  "policies": {
    "checkIn": "14:00",
    "checkOut": "11:00",
    "cancellation": "Free cancellation up to 48 hours before check-in; cancellations inside 48 hours are charged one night."
  }
}
```

```bash
curl -s "$BASE/api/tours?category=umrah&limit=2" \
  | jq '{total: .data.total, items: [.data.items[] | {id, title, nights, priceFrom}]}'

curl -s "$BASE/api/tours/umrah-economy-9n" \
  | jq '{id: .data.id, days: .data.days, departure: .data.departures[0]}'
```

SAMPLE output:

```json
{
  "total": 4,
  "items": [
    { "id": "umrah-economy-9n", "title": "Umrah Economy: Makkah & Madinah", "nights": 9, "priceFrom": { "amount": 128000, "currency": "BDT" } },
    { "id": "umrah-family-7n", "title": "Umrah Family: Together in the Haramayn", "nights": 7, "priceFrom": { "amount": 149000, "currency": "BDT" } }
  ]
}
```

```json
{
  "id": "umrah-economy-9n",
  "days": 10,
  "departure": { "date": "2027-01-15", "price": 128000, "seatsLeft": 14 }
}
```

### Visa list, detail and inquiry

```bash
curl -s "$BASE/api/visa?country=Sri%20Lanka" \
  | jq '{total: .data.total, items: [.data.items[] | {id, title, priceFrom}]}'

curl -s "$BASE/api/visa/visa-sri-lanka-eta" \
  | jq '{id: .data.id, type: .data.visaType, fees: .data.fees}'
```

SAMPLE output:

```json
{
  "total": 1,
  "items": [
    { "id": "visa-sri-lanka-eta", "title": "Sri Lanka Tourist ETA", "priceFrom": { "amount": 4500, "currency": "BDT" } }
  ]
}
```

```json
{ "id": "visa-sri-lanka-eta", "type": "Tourist Visa", "fees": { "service": 500, "government": 4000 } }
```

```bash
INQUIRY=$(jq -n --arg email "$EMAIL" '{
  visaId: "visa-sri-lanka-eta",
  name: "Sample Applicant",
  email: $email,
  mobile: "1712345678",
  travelDate: "2027-03-10",
  travellers: 2,
  message: "Sample inquiry for API docs walkthrough.",
  consent: true
}')

curl -s -X POST "$BASE/api/visa/inquiries" \
  -H 'Content-Type: application/json' -d "$INQUIRY" \
  | jq '{status, data: .data}'
```

SAMPLE output:

```json
{
  "status": true,
  "data": {
    "inquiryId": "VINQ-20261230-0003",
    "receivedAt": "2026-12-30T19:54:21Z",
    "sampleData": true
  }
}
```

`consent: true` is mandatory (`422` otherwise) and the inquiry route is
public. A non-existent `visaId` returns `404 NOT_FOUND`.

## 16. Content

```bash
curl -s "$BASE/api/content/offers?type=flight&limit=2" \
  | jq '{total: .data.total, offers: [.data.offers[] | {id, type, title, promoCode}]}'
```

SAMPLE output:

```json
{
  "total": 4,
  "offers": [
    { "id": "first-flight-credit", "type": "flight", "title": "A softer landing on your first flight", "promoCode": "SAMPLE10" },
    { "id": "coast-before-sunday", "type": "flight", "title": "Coast before Sunday", "promoCode": "COAST5" }
  ]
}
```

`GET /api/content/home` returns the full home payload (banners, offers,
destinations, top airlines, hot deals, trust block; see `endpoints.md`).

## 17. Error probes

```bash
# No token
curl -s "$BASE/api/auth/session" | jq '{status, status_code, message, error_code}'

# Missing resource
curl -s "$BASE/api/catalog/airports/ZZZ" | jq '{status, status_code, message, error_code}'

# Business validation
curl -s "$BASE/api/hotels?checkIn=2027-02-05&checkOut=2027-02-01" \
  | jq '{status, status_code, message, error_code}'
```

SAMPLE output:

```json
{ "status": false, "status_code": 401, "message": "Sign in to continue.", "error_code": "AUTH_REQUIRED" }
{ "status": false, "status_code": 404, "message": "Airport not found.", "error_code": "NOT_FOUND" }
{ "status": false, "status_code": 422, "message": "checkOut must be after checkIn.", "error_code": "VALIDATION_FAILED" }
```

Other error shapes verified during the docs pass are in
[`ERRORS.md`](ERRORS.md), including `400 INVALID_OTP`, `400 INVALID_TOKEN`,
`405 METHOD_NOT_ALLOWED`, `409 CONFLICT` (booking state), `409 NOT_CONFIRMED`,
`413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE` and `429 RATE_LIMITED`.

## 18. Logout

```bash
curl -s -X POST "$BASE/api/auth/logout" -H "Authorization: Bearer $TOKEN" \
  | jq '{status, message}'

curl -s "$BASE/api/auth/session" -H "Authorization: Bearer $TOKEN" \
  | jq '{status, status_code, error_code}'
```

SAMPLE output:

```json
{ "status": true, "message": "Logged out." }
{ "status": false, "status_code": 401, "error_code": "AUTH_REQUIRED" }
```

## Notes

- All successful payloads are under `data`; `message`/`status`/`status_code`
  are always present. See [`README.md`](README.md#response-envelope).
- Everything is in process memory. Restarting the API discards the account,
  token, search sessions, bookings and travellers created above.
- The mock prices, PNRs, invoice numbers and IDs are generated sample data and
  are not real inventory or revenue.
- For a clean rerun use a new `EMAIL` (the timestamped variable) and wait for
  the auth rate-limit windows if you have exceeded them.
