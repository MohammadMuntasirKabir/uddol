"""Uddol-owned catalog master data: airports, city groups, countries, geo data.

Curated from public knowledge of IATA airport codes, ISO 3166 country codes and
IANA time zones (no third-party site payloads). Every entry is a real, scheduled
service airport or a real administrative/city name.

``utcOffsetMinutes`` is the standard (non-DST) offset for the airport's IANA
zone; ``timezone`` is authoritative whenever DST applies (e.g. LHR is +60 in
summer while the stored standard offset is 0).

This module is a pure data/index module: everything is built once at import and
never recomputed per request.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from collections import Counter
from typing import Any

CATALOG_VERSION = "2026-12-30.1"
CATALOG_UPDATED_AT = "2026-12-30T00:00:00Z"
CATALOG_DATE = "2026-12-30"

# ---------------------------------------------------------------------------
# Countries (ISO 3166-1 alpha-2 / alpha-3, ITU dialling prefix, Uddol region)
# ---------------------------------------------------------------------------

# fmt: off
COUNTRIES: tuple[dict[str, str], ...] = (
    {"code": "BD", "name": "Bangladesh", "iso3": "BGD", "dialCode": "+880", "region": "South Asia"},
    {"code": "IN", "name": "India", "iso3": "IND", "dialCode": "+91", "region": "South Asia"},
    {"code": "NP", "name": "Nepal", "iso3": "NPL", "dialCode": "+977", "region": "South Asia"},
    {"code": "LK", "name": "Sri Lanka", "iso3": "LKA", "dialCode": "+94", "region": "South Asia"},
    {"code": "MV", "name": "Maldives", "iso3": "MDV", "dialCode": "+960", "region": "South Asia"},
    {"code": "PK", "name": "Pakistan", "iso3": "PAK", "dialCode": "+92", "region": "South Asia"},
    {"code": "BT", "name": "Bhutan", "iso3": "BTN", "dialCode": "+975", "region": "South Asia"},
    {"code": "MM", "name": "Myanmar", "iso3": "MMR", "dialCode": "+95", "region": "Southeast Asia"},
    {"code": "TH", "name": "Thailand", "iso3": "THA", "dialCode": "+66", "region": "Southeast Asia"},
    {"code": "MY", "name": "Malaysia", "iso3": "MYS", "dialCode": "+60", "region": "Southeast Asia"},
    {"code": "SG", "name": "Singapore", "iso3": "SGP", "dialCode": "+65", "region": "Southeast Asia"},
    {"code": "ID", "name": "Indonesia", "iso3": "IDN", "dialCode": "+62", "region": "Southeast Asia"},
    {"code": "PH", "name": "Philippines", "iso3": "PHL", "dialCode": "+63", "region": "Southeast Asia"},
    {"code": "VN", "name": "Vietnam", "iso3": "VNM", "dialCode": "+84", "region": "Southeast Asia"},
    {"code": "KH", "name": "Cambodia", "iso3": "KHM", "dialCode": "+855", "region": "Southeast Asia"},
    {"code": "LA", "name": "Laos", "iso3": "LAO", "dialCode": "+856", "region": "Southeast Asia"},
    {"code": "BN", "name": "Brunei", "iso3": "BRN", "dialCode": "+673", "region": "Southeast Asia"},
    {"code": "HK", "name": "Hong Kong", "iso3": "HKG", "dialCode": "+852", "region": "East Asia"},
    {"code": "TW", "name": "Taiwan", "iso3": "TWN", "dialCode": "+886", "region": "East Asia"},
    {"code": "CN", "name": "China", "iso3": "CHN", "dialCode": "+86", "region": "East Asia"},
    {"code": "JP", "name": "Japan", "iso3": "JPN", "dialCode": "+81", "region": "East Asia"},
    {"code": "KR", "name": "South Korea", "iso3": "KOR", "dialCode": "+82", "region": "East Asia"},
    {"code": "AE", "name": "United Arab Emirates", "iso3": "ARE", "dialCode": "+971", "region": "Middle East"},
    {"code": "QA", "name": "Qatar", "iso3": "QAT", "dialCode": "+974", "region": "Middle East"},
    {"code": "BH", "name": "Bahrain", "iso3": "BHR", "dialCode": "+973", "region": "Middle East"},
    {"code": "KW", "name": "Kuwait", "iso3": "KWT", "dialCode": "+965", "region": "Middle East"},
    {"code": "SA", "name": "Saudi Arabia", "iso3": "SAU", "dialCode": "+966", "region": "Middle East"},
    {"code": "OM", "name": "Oman", "iso3": "OMN", "dialCode": "+968", "region": "Middle East"},
    {"code": "TR", "name": "Türkiye", "iso3": "TUR", "dialCode": "+90", "region": "Europe"},
    {"code": "IL", "name": "Israel", "iso3": "ISR", "dialCode": "+972", "region": "Middle East"},
    {"code": "JO", "name": "Jordan", "iso3": "JOR", "dialCode": "+962", "region": "Middle East"},
    {"code": "IR", "name": "Iran", "iso3": "IRN", "dialCode": "+98", "region": "Middle East"},
    {"code": "GB", "name": "United Kingdom", "iso3": "GBR", "dialCode": "+44", "region": "Europe"},
    {"code": "FR", "name": "France", "iso3": "FRA", "dialCode": "+33", "region": "Europe"},
    {"code": "NL", "name": "Netherlands", "iso3": "NLD", "dialCode": "+31", "region": "Europe"},
    {"code": "BE", "name": "Belgium", "iso3": "BEL", "dialCode": "+32", "region": "Europe"},
    {"code": "DE", "name": "Germany", "iso3": "DEU", "dialCode": "+49", "region": "Europe"},
    {"code": "CH", "name": "Switzerland", "iso3": "CHE", "dialCode": "+41", "region": "Europe"},
    {"code": "AT", "name": "Austria", "iso3": "AUT", "dialCode": "+43", "region": "Europe"},
    {"code": "ES", "name": "Spain", "iso3": "ESP", "dialCode": "+34", "region": "Europe"},
    {"code": "IT", "name": "Italy", "iso3": "ITA", "dialCode": "+39", "region": "Europe"},
    {"code": "PT", "name": "Portugal", "iso3": "PRT", "dialCode": "+351", "region": "Europe"},
    {"code": "GR", "name": "Greece", "iso3": "GRC", "dialCode": "+30", "region": "Europe"},
    {"code": "RU", "name": "Russia", "iso3": "RUS", "dialCode": "+7", "region": "Europe"},
    {"code": "PL", "name": "Poland", "iso3": "POL", "dialCode": "+48", "region": "Europe"},
    {"code": "CZ", "name": "Czechia", "iso3": "CZE", "dialCode": "+420", "region": "Europe"},
    {"code": "HU", "name": "Hungary", "iso3": "HUN", "dialCode": "+36", "region": "Europe"},
    {"code": "RO", "name": "Romania", "iso3": "ROU", "dialCode": "+40", "region": "Europe"},
    {"code": "DK", "name": "Denmark", "iso3": "DNK", "dialCode": "+45", "region": "Europe"},
    {"code": "SE", "name": "Sweden", "iso3": "SWE", "dialCode": "+46", "region": "Europe"},
    {"code": "NO", "name": "Norway", "iso3": "NOR", "dialCode": "+47", "region": "Europe"},
    {"code": "FI", "name": "Finland", "iso3": "FIN", "dialCode": "+358", "region": "Europe"},
    {"code": "IE", "name": "Ireland", "iso3": "IRL", "dialCode": "+353", "region": "Europe"},
    {"code": "IS", "name": "Iceland", "iso3": "ISL", "dialCode": "+354", "region": "Europe"},
    {"code": "MT", "name": "Malta", "iso3": "MLT", "dialCode": "+356", "region": "Europe"},
    {"code": "CY", "name": "Cyprus", "iso3": "CYP", "dialCode": "+357", "region": "Europe"},
    {"code": "US", "name": "United States", "iso3": "USA", "dialCode": "+1", "region": "North America"},
    {"code": "CA", "name": "Canada", "iso3": "CAN", "dialCode": "+1", "region": "North America"},
    {"code": "MX", "name": "Mexico", "iso3": "MEX", "dialCode": "+52", "region": "North America"},
    {"code": "BR", "name": "Brazil", "iso3": "BRA", "dialCode": "+55", "region": "South America"},
    {"code": "AR", "name": "Argentina", "iso3": "ARG", "dialCode": "+54", "region": "South America"},
    {"code": "CL", "name": "Chile", "iso3": "CHL", "dialCode": "+56", "region": "South America"},
    {"code": "PE", "name": "Peru", "iso3": "PER", "dialCode": "+51", "region": "South America"},
    {"code": "CO", "name": "Colombia", "iso3": "COL", "dialCode": "+57", "region": "South America"},
    {"code": "EG", "name": "Egypt", "iso3": "EGY", "dialCode": "+20", "region": "Africa"},
    {"code": "ET", "name": "Ethiopia", "iso3": "ETH", "dialCode": "+251", "region": "Africa"},
    {"code": "KE", "name": "Kenya", "iso3": "KEN", "dialCode": "+254", "region": "Africa"},
    {"code": "TZ", "name": "Tanzania", "iso3": "TZA", "dialCode": "+255", "region": "Africa"},
    {"code": "NG", "name": "Nigeria", "iso3": "NGA", "dialCode": "+234", "region": "Africa"},
    {"code": "GH", "name": "Ghana", "iso3": "GHA", "dialCode": "+233", "region": "Africa"},
    {"code": "MA", "name": "Morocco", "iso3": "MAR", "dialCode": "+212", "region": "Africa"},
    {"code": "ZA", "name": "South Africa", "iso3": "ZAF", "dialCode": "+27", "region": "Africa"},
    {"code": "MU", "name": "Mauritius", "iso3": "MUS", "dialCode": "+230", "region": "Africa"},
    {"code": "AU", "name": "Australia", "iso3": "AUS", "dialCode": "+61", "region": "Oceania"},
    {"code": "NZ", "name": "New Zealand", "iso3": "NZL", "dialCode": "+64", "region": "Oceania"},
)
# fmt: on

_COUNTRY_BY_CODE: dict[str, dict[str, str]] = {country["code"]: country for country in COUNTRIES}

# ---------------------------------------------------------------------------
# Airports: (IATA code, name, city, countryCode, IANA timezone, UTC offset mins, lat, lon)
# ---------------------------------------------------------------------------

# fmt: off
_AIRPORT_ROWS: tuple[tuple[str, str, str, str, str, int, float, float], ...] = (
    # Bangladesh (8 scheduled-service airports, the domestic network)
    ("DAC", "Hazrat Shahjalal International Airport", "Dhaka", "BD", "Asia/Dhaka", 360, 23.8433, 90.3978),
    ("CXB", "Cox's Bazar Airport", "Cox's Bazar", "BD", "Asia/Dhaka", 360, 21.4522, 91.9639),
    ("CGP", "Shah Amanat International Airport", "Chattogram", "BD", "Asia/Dhaka", 360, 22.2496, 91.8133),
    ("ZYL", "Osmani International Airport", "Sylhet", "BD", "Asia/Dhaka", 360, 24.9632, 91.8668),
    ("JSR", "Jashore Airport", "Jashore", "BD", "Asia/Dhaka", 360, 23.1838, 89.1608),
    ("BZL", "Barishal Airport", "Barishal", "BD", "Asia/Dhaka", 360, 22.8010, 90.3011),
    ("SPD", "Saidpur Airport", "Saidpur", "BD", "Asia/Dhaka", 360, 25.7592, 88.9089),
    ("RJH", "Shah Makhdum Airport", "Rajshahi", "BD", "Asia/Dhaka", 360, 24.4372, 88.6165),
    # India
    ("DEL", "Indira Gandhi International Airport", "Delhi", "IN", "Asia/Kolkata", 330, 28.5562, 77.1000),
    ("BOM", "Chhatrapati Shivaji Maharaj International Airport", "Mumbai", "IN", "Asia/Kolkata", 330, 19.0896, 72.8656),
    ("CCU", "Netaji Subhas Chandra Bose International Airport", "Kolkata", "IN", "Asia/Kolkata", 330, 22.6547, 88.4467),
    ("MAA", "Chennai International Airport", "Chennai", "IN", "Asia/Kolkata", 330, 12.9941, 80.1709),
    ("BLR", "Kempegowda International Airport", "Bengaluru", "IN", "Asia/Kolkata", 330, 13.1986, 77.7066),
    ("HYD", "Rajiv Gandhi International Airport", "Hyderabad", "IN", "Asia/Kolkata", 330, 17.2403, 78.4294),
    ("COK", "Cochin International Airport", "Kochi", "IN", "Asia/Kolkata", 330, 10.1520, 76.4019),
    ("TRV", "Trivandrum International Airport", "Thiruvananthapuram", "IN", "Asia/Kolkata", 330, 8.4821, 76.9201),
    ("AMD", "Sardar Vallabhbhai Patel International Airport", "Ahmedabad", "IN", "Asia/Kolkata", 330, 23.0716, 72.6347),
    ("PNQ", "Pune Airport", "Pune", "IN", "Asia/Kolkata", 330, 18.5821, 73.9197),
    ("GOI", "Goa International Airport", "Goa", "IN", "Asia/Kolkata", 330, 15.3808, 73.8314),
    ("JAI", "Jaipur International Airport", "Jaipur", "IN", "Asia/Kolkata", 330, 26.8242, 75.8122),
    ("LKO", "Chaudhary Charan Singh International Airport", "Lucknow", "IN", "Asia/Kolkata", 330, 26.7606, 80.8893),
    ("PAT", "Jay Prakash Narayan International Airport", "Patna", "IN", "Asia/Kolkata", 330, 25.5913, 85.0880),
    ("BBI", "Biju Patnaik International Airport", "Bhubaneswar", "IN", "Asia/Kolkata", 330, 20.2444, 85.8178),
    ("IXC", "Shaheed Bhagat Singh International Airport", "Chandigarh", "IN", "Asia/Kolkata", 330, 30.6735, 76.7885),
    ("GAU", "Lokpriya Gopinath Bordoloi International Airport", "Guwahati", "IN", "Asia/Kolkata", 330, 26.1061, 91.5859),
    ("SXR", "Sheikh ul-Alam International Airport", "Srinagar", "IN", "Asia/Kolkata", 330, 33.9871, 74.7742),
    ("IXB", "Bagdogra Airport", "Bagdogra", "IN", "Asia/Kolkata", 330, 26.6812, 88.3286),
    ("VNS", "Lal Bahadur Shastri International Airport", "Varanasi", "IN", "Asia/Kolkata", 330, 25.4524, 82.8593),
    ("ATQ", "Sri Guru Ram Dass Jee International Airport", "Amritsar", "IN", "Asia/Kolkata", 330, 31.7096, 74.7973),
    ("NAG", "Dr. Babasaheb Ambedkar International Airport", "Nagpur", "IN", "Asia/Kolkata", 330, 21.0922, 79.0472),
    ("VTZ", "Visakhapatnam International Airport", "Visakhapatnam", "IN", "Asia/Kolkata", 330, 17.7212, 83.2245),
    ("CJB", "Coimbatore International Airport", "Coimbatore", "IN", "Asia/Kolkata", 330, 11.0300, 77.0434),
    ("IXM", "Madurai International Airport", "Madurai", "IN", "Asia/Kolkata", 330, 9.8345, 78.0934),
    # South Asia neighbourhood
    ("KTM", "Tribhuvan International Airport", "Kathmandu", "NP", "Asia/Kathmandu", 345, 27.6966, 85.3591),
    ("CMB", "Bandaranaike International Airport", "Colombo", "LK", "Asia/Colombo", 330, 7.1808, 79.8841),
    ("MLE", "Velana International Airport", "Male", "MV", "Indian/Maldives", 300, 4.1918, 73.5291),
    ("KHI", "Jinnah International Airport", "Karachi", "PK", "Asia/Karachi", 300, 24.9065, 67.1608),
    ("LHE", "Allama Iqbal International Airport", "Lahore", "PK", "Asia/Karachi", 300, 31.5216, 74.4036),
    ("ISB", "Islamabad International Airport", "Islamabad", "PK", "Asia/Karachi", 300, 33.5607, 72.8516),
    ("PBH", "Paro International Airport", "Paro", "BT", "Asia/Thimphu", 360, 27.4032, 89.4250),
    ("RGN", "Yangon International Airport", "Yangon", "MM", "Asia/Yangon", 390, 16.9073, 96.1332),
    ("MDL", "Mandalay International Airport", "Mandalay", "MM", "Asia/Yangon", 390, 21.7018, 95.9779),
    # Southeast Asia
    ("BKK", "Suvarnabhumi Airport", "Bangkok", "TH", "Asia/Bangkok", 420, 13.6900, 100.7501),
    ("DMK", "Don Mueang International Airport", "Bangkok", "TH", "Asia/Bangkok", 420, 13.9126, 100.6068),
    ("HKT", "Phuket International Airport", "Phuket", "TH", "Asia/Bangkok", 420, 8.1132, 98.3169),
    ("CNX", "Chiang Mai International Airport", "Chiang Mai", "TH", "Asia/Bangkok", 420, 18.7712, 98.9626),
    ("KUL", "Kuala Lumpur International Airport", "Kuala Lumpur", "MY", "Asia/Kuala_Lumpur", 480, 2.7456, 101.7072),
    ("PEN", "Penang International Airport", "Penang", "MY", "Asia/Kuala_Lumpur", 480, 5.2971, 100.2769),
    ("BKI", "Kota Kinabalu International Airport", "Kota Kinabalu", "MY", "Asia/Kuala_Lumpur", 480, 5.9372, 116.0510),
    ("KCH", "Kuching International Airport", "Kuching", "MY", "Asia/Kuala_Lumpur", 480, 1.4847, 110.3470),
    ("LGK", "Langkawi International Airport", "Langkawi", "MY", "Asia/Kuala_Lumpur", 480, 6.3297, 99.7287),
    ("SIN", "Singapore Changi Airport", "Singapore", "SG", "Asia/Singapore", 480, 1.3644, 103.9915),
    ("CGK", "Soekarno-Hatta International Airport", "Jakarta", "ID", "Asia/Jakarta", 420, -6.1256, 106.6559),
    ("DPS", "I Gusti Ngurah Rai International Airport", "Denpasar", "ID", "Asia/Makassar", 480, -8.7482, 115.1671),
    ("SUB", "Juanda International Airport", "Surabaya", "ID", "Asia/Jakarta", 420, -7.3798, 112.7870),
    ("KNO", "Kualanamu International Airport", "Medan", "ID", "Asia/Jakarta", 420, 3.6422, 98.8853),
    ("UPG", "Sultan Hasanuddin International Airport", "Makassar", "ID", "Asia/Makassar", 480, -5.0616, 119.5540),
    ("MNL", "Ninoy Aquino International Airport", "Manila", "PH", "Asia/Manila", 480, 14.5086, 121.0198),
    ("CEB", "Mactan-Cebu International Airport", "Cebu", "PH", "Asia/Manila", 480, 10.3075, 123.9794),
    ("DVO", "Francisco Bangoy International Airport", "Davao", "PH", "Asia/Manila", 480, 7.1255, 125.6460),
    ("HAN", "Noi Bai International Airport", "Hanoi", "VN", "Asia/Ho_Chi_Minh", 420, 21.2187, 105.8042),
    ("SGN", "Tan Son Nhat International Airport", "Ho Chi Minh City", "VN", "Asia/Ho_Chi_Minh", 420, 10.8188, 106.6520),
    ("DAD", "Da Nang International Airport", "Da Nang", "VN", "Asia/Ho_Chi_Minh", 420, 16.0439, 108.1994),
    ("PQC", "Phu Quoc International Airport", "Phu Quoc", "VN", "Asia/Ho_Chi_Minh", 420, 10.1698, 103.9931),
    ("PNH", "Phnom Penh International Airport", "Phnom Penh", "KH", "Asia/Phnom_Penh", 420, 11.5466, 104.8440),
    ("VTE", "Wattay International Airport", "Vientiane", "LA", "Asia/Vientiane", 420, 17.9883, 102.5633),
    ("BWN", "Brunei International Airport", "Bandar Seri Begawan", "BN", "Asia/Brunei", 480, 4.9031, 114.9336),
    # East Asia
    ("HKG", "Hong Kong International Airport", "Hong Kong", "HK", "Asia/Hong_Kong", 480, 22.3080, 113.9185),
    ("TPE", "Taiwan Taoyuan International Airport", "Taipei", "TW", "Asia/Taipei", 480, 25.0777, 121.2328),
    ("KHH", "Kaohsiung International Airport", "Kaohsiung", "TW", "Asia/Taipei", 480, 22.5771, 120.3500),
    ("PEK", "Beijing Capital International Airport", "Beijing", "CN", "Asia/Shanghai", 480, 40.0799, 116.6031),
    ("PKX", "Beijing Daxing International Airport", "Beijing", "CN", "Asia/Shanghai", 480, 39.5098, 116.4105),
    ("PVG", "Shanghai Pudong International Airport", "Shanghai", "CN", "Asia/Shanghai", 480, 31.1443, 121.8083),
    ("SHA", "Shanghai Hongqiao International Airport", "Shanghai", "CN", "Asia/Shanghai", 480, 31.1979, 121.3363),
    ("CAN", "Guangzhou Baiyun International Airport", "Guangzhou", "CN", "Asia/Shanghai", 480, 23.3924, 113.2988),
    ("SZX", "Shenzhen Bao'an International Airport", "Shenzhen", "CN", "Asia/Shanghai", 480, 22.6393, 113.8107),
    ("CTU", "Chengdu Shuangliu International Airport", "Chengdu", "CN", "Asia/Shanghai", 480, 30.5785, 103.9471),
    ("TFU", "Chengdu Tianfu International Airport", "Chengdu", "CN", "Asia/Shanghai", 480, 30.3190, 104.4450),
    ("XIY", "Xi'an Xianyang International Airport", "Xi'an", "CN", "Asia/Shanghai", 480, 34.4471, 108.7516),
    ("HGH", "Hangzhou Xiaoshan International Airport", "Hangzhou", "CN", "Asia/Shanghai", 480, 30.2295, 120.4345),
    ("WUH", "Wuhan Tianhe International Airport", "Wuhan", "CN", "Asia/Shanghai", 480, 30.7838, 114.2081),
    ("NKG", "Nanjing Lukou International Airport", "Nanjing", "CN", "Asia/Shanghai", 480, 31.7420, 118.8620),
    ("XMN", "Xiamen Gaoqi International Airport", "Xiamen", "CN", "Asia/Shanghai", 480, 24.5440, 118.1277),
    ("KMG", "Kunming Changshui International Airport", "Kunming", "CN", "Asia/Shanghai", 480, 25.1019, 102.9292),
    ("CKG", "Chongqing Jiangbei International Airport", "Chongqing", "CN", "Asia/Shanghai", 480, 29.7192, 106.6417),
    ("TSN", "Tianjin Binhai International Airport", "Tianjin", "CN", "Asia/Shanghai", 480, 39.1244, 117.3462),
    ("HAK", "Haikou Meilan International Airport", "Haikou", "CN", "Asia/Shanghai", 480, 19.9349, 110.4589),
    ("SYX", "Sanya Phoenix International Airport", "Sanya", "CN", "Asia/Shanghai", 480, 18.3029, 109.4123),
    ("NRT", "Narita International Airport", "Tokyo", "JP", "Asia/Tokyo", 540, 35.7720, 140.3929),
    ("HND", "Tokyo Haneda Airport", "Tokyo", "JP", "Asia/Tokyo", 540, 35.5494, 139.7798),
    ("KIX", "Kansai International Airport", "Osaka", "JP", "Asia/Tokyo", 540, 34.4347, 135.2440),
    ("ITM", "Osaka Itami Airport", "Osaka", "JP", "Asia/Tokyo", 540, 34.7855, 135.4382),
    ("CTS", "New Chitose Airport", "Sapporo", "JP", "Asia/Tokyo", 540, 42.7752, 141.6923),
    ("FUK", "Fukuoka Airport", "Fukuoka", "JP", "Asia/Tokyo", 540, 33.5859, 130.4507),
    ("NGO", "Chubu Centrair International Airport", "Nagoya", "JP", "Asia/Tokyo", 540, 34.8584, 136.8054),
    ("OKA", "Naha Airport", "Naha", "JP", "Asia/Tokyo", 540, 26.1958, 127.6459),
    ("ICN", "Incheon International Airport", "Seoul", "KR", "Asia/Seoul", 540, 37.4602, 126.4407),
    ("GMP", "Gimpo International Airport", "Seoul", "KR", "Asia/Seoul", 540, 37.5583, 126.7906),
    ("PUS", "Gimhae International Airport", "Busan", "KR", "Asia/Seoul", 540, 35.1795, 128.9382),
    ("CJU", "Jeju International Airport", "Jeju", "KR", "Asia/Seoul", 540, 33.5104, 126.4910),
    # Middle East
    ("DXB", "Dubai International Airport", "Dubai", "AE", "Asia/Dubai", 240, 25.2532, 55.3657),
    ("DWC", "Al Maktoum International Airport", "Dubai", "AE", "Asia/Dubai", 240, 24.8964, 55.1614),
    ("AUH", "Zayed International Airport", "Abu Dhabi", "AE", "Asia/Dubai", 240, 24.4330, 54.6511),
    ("SHJ", "Sharjah International Airport", "Sharjah", "AE", "Asia/Dubai", 240, 25.3286, 55.5172),
    ("DOH", "Hamad International Airport", "Doha", "QA", "Asia/Qatar", 180, 25.2731, 51.6081),
    ("BAH", "Bahrain International Airport", "Manama", "BH", "Asia/Bahrain", 180, 26.2708, 50.6336),
    ("KWI", "Kuwait International Airport", "Kuwait City", "KW", "Asia/Kuwait", 180, 29.2266, 47.9689),
    ("RUH", "King Khalid International Airport", "Riyadh", "SA", "Asia/Riyadh", 180, 24.9576, 46.6988),
    ("JED", "King Abdulaziz International Airport", "Jeddah", "SA", "Asia/Riyadh", 180, 21.6796, 39.1565),
    ("DMM", "King Fahd International Airport", "Dammam", "SA", "Asia/Riyadh", 180, 26.4712, 49.7979),
    ("MED", "Prince Mohammad bin Abdulaziz International Airport", "Medina", "SA", "Asia/Riyadh", 180, 24.5534, 39.7051),
    ("MCT", "Muscat International Airport", "Muscat", "OM", "Asia/Muscat", 240, 23.5933, 58.2844),
    ("SLL", "Salalah International Airport", "Salalah", "OM", "Asia/Muscat", 240, 17.0387, 54.0913),
    ("IST", "Istanbul Airport", "Istanbul", "TR", "Europe/Istanbul", 180, 41.2753, 28.7519),
    ("SAW", "Istanbul Sabiha Gokcen International Airport", "Istanbul", "TR", "Europe/Istanbul", 180, 40.8986, 29.3092),
    ("ESB", "Ankara Esenboga International Airport", "Ankara", "TR", "Europe/Istanbul", 180, 40.1281, 32.9951),
    ("ADB", "Izmir Adnan Menderes Airport", "Izmir", "TR", "Europe/Istanbul", 180, 38.2924, 27.1568),
    ("AYT", "Antalya Airport", "Antalya", "TR", "Europe/Istanbul", 180, 36.8987, 30.8005),
    ("TZX", "Trabzon Airport", "Trabzon", "TR", "Europe/Istanbul", 180, 40.9951, 39.7897),
    ("TLV", "Ben Gurion Airport", "Tel Aviv", "IL", "Asia/Jerusalem", 120, 32.0055, 34.8854),
    ("AMM", "Queen Alia International Airport", "Amman", "JO", "Asia/Amman", 180, 31.7226, 35.9932),
    ("IKA", "Imam Khomeini International Airport", "Tehran", "IR", "Asia/Tehran", 210, 35.4161, 51.1522),
    ("MHD", "Mashhad International Airport", "Mashhad", "IR", "Asia/Tehran", 210, 36.2352, 59.6410),
    # Europe
    ("LHR", "Heathrow Airport", "London", "GB", "Europe/London", 0, 51.4700, -0.4543),
    ("LGW", "Gatwick Airport", "London", "GB", "Europe/London", 0, 51.1537, -0.1821),
    ("STN", "London Stansted Airport", "London", "GB", "Europe/London", 0, 51.8850, 0.2350),
    ("MAN", "Manchester Airport", "Manchester", "GB", "Europe/London", 0, 53.3537, -2.2750),
    ("EDI", "Edinburgh Airport", "Edinburgh", "GB", "Europe/London", 0, 55.9500, -3.3725),
    ("BHX", "Birmingham Airport", "Birmingham", "GB", "Europe/London", 0, 52.4539, -1.7480),
    ("CDG", "Charles de Gaulle Airport", "Paris", "FR", "Europe/Paris", 60, 49.0097, 2.5479),
    ("ORY", "Paris Orly Airport", "Paris", "FR", "Europe/Paris", 60, 48.7233, 2.3794),
    ("NCE", "Cote d'Azur Airport", "Nice", "FR", "Europe/Paris", 60, 43.6653, 7.2150),
    ("LYS", "Lyon-Saint Exupery Airport", "Lyon", "FR", "Europe/Paris", 60, 45.7256, 5.0811),
    ("MRS", "Marseille Provence Airport", "Marseille", "FR", "Europe/Paris", 60, 43.4393, 5.2214),
    ("AMS", "Amsterdam Airport Schiphol", "Amsterdam", "NL", "Europe/Amsterdam", 60, 52.3105, 4.7683),
    ("BRU", "Brussels Airport", "Brussels", "BE", "Europe/Brussels", 60, 50.9014, 4.4844),
    ("FRA", "Frankfurt Airport", "Frankfurt", "DE", "Europe/Berlin", 60, 50.0379, 8.5622),
    ("MUC", "Munich Airport", "Munich", "DE", "Europe/Berlin", 60, 48.3538, 11.7861),
    ("BER", "Berlin Brandenburg Airport", "Berlin", "DE", "Europe/Berlin", 60, 52.3667, 13.5033),
    ("DUS", "Dusseldorf Airport", "Dusseldorf", "DE", "Europe/Berlin", 60, 51.2895, 6.7668),
    ("HAM", "Hamburg Airport", "Hamburg", "DE", "Europe/Berlin", 60, 53.6304, 9.9882),
    ("CGN", "Cologne Bonn Airport", "Cologne", "DE", "Europe/Berlin", 60, 50.8659, 7.1427),
    ("STR", "Stuttgart Airport", "Stuttgart", "DE", "Europe/Berlin", 60, 48.6899, 9.2220),
    ("ZRH", "Zurich Airport", "Zurich", "CH", "Europe/Zurich", 60, 47.4647, 8.5492),
    ("GVA", "Geneva Airport", "Geneva", "CH", "Europe/Zurich", 60, 46.2381, 6.1089),
    ("VIE", "Vienna International Airport", "Vienna", "AT", "Europe/Vienna", 60, 48.1103, 16.5697),
    ("MAD", "Adolfo Suarez Madrid-Barajas Airport", "Madrid", "ES", "Europe/Madrid", 60, 40.4983, -3.5676),
    ("BCN", "Josep Tarradellas Barcelona-El Prat Airport", "Barcelona", "ES", "Europe/Madrid", 60, 41.2974, 2.0833),
    ("PMI", "Palma de Mallorca Airport", "Palma", "ES", "Europe/Madrid", 60, 39.5517, 2.7388),
    ("AGP", "Malaga-Costa del Sol Airport", "Malaga", "ES", "Europe/Madrid", 60, 36.6749, -4.4991),
    ("FCO", "Leonardo da Vinci-Fiumicino Airport", "Rome", "IT", "Europe/Rome", 60, 41.8003, 12.2389),
    ("MXP", "Milan Malpensa Airport", "Milan", "IT", "Europe/Rome", 60, 45.6306, 8.7281),
    ("LIN", "Milan Linate Airport", "Milan", "IT", "Europe/Rome", 60, 45.4451, 9.2767),
    ("VCE", "Venice Marco Polo Airport", "Venice", "IT", "Europe/Rome", 60, 45.5053, 12.3519),
    ("NAP", "Naples International Airport", "Naples", "IT", "Europe/Rome", 60, 40.8860, 14.2908),
    ("CTA", "Catania-Fontanarossa Airport", "Catania", "IT", "Europe/Rome", 60, 37.4668, 15.0664),
    ("LIS", "Humberto Delgado Airport", "Lisbon", "PT", "Europe/Lisbon", 0, 38.7742, -9.1342),
    ("OPO", "Francisco Sa Carneiro Airport", "Porto", "PT", "Europe/Lisbon", 0, 41.2481, -8.6814),
    ("ATH", "Athens International Airport", "Athens", "GR", "Europe/Athens", 120, 37.9364, 23.9445),
    ("SVO", "Sheremetyevo International Airport", "Moscow", "RU", "Europe/Moscow", 180, 55.9726, 37.4146),
    ("DME", "Domodedovo International Airport", "Moscow", "RU", "Europe/Moscow", 180, 55.4088, 37.9063),
    ("LED", "Pulkovo Airport", "Saint Petersburg", "RU", "Europe/Moscow", 180, 59.8003, 30.2625),
    ("WAW", "Warsaw Chopin Airport", "Warsaw", "PL", "Europe/Warsaw", 60, 52.1657, 20.9671),
    ("KRK", "Krakow John Paul II International Airport", "Krakow", "PL", "Europe/Warsaw", 60, 50.0777, 19.7848),
    ("PRG", "Vaclav Havel Airport Prague", "Prague", "CZ", "Europe/Prague", 60, 50.1008, 14.2600),
    ("BUD", "Budapest Ferenc Liszt International Airport", "Budapest", "HU", "Europe/Budapest", 60, 47.4369, 19.2556),
    ("OTP", "Henri Coanda International Airport", "Bucharest", "RO", "Europe/Bucharest", 120, 44.5711, 26.0858),
    ("CPH", "Copenhagen Airport", "Copenhagen", "DK", "Europe/Copenhagen", 60, 55.6180, 12.6508),
    ("ARN", "Stockholm Arlanda Airport", "Stockholm", "SE", "Europe/Stockholm", 60, 59.6519, 17.9186),
    ("OSL", "Oslo Airport", "Oslo", "NO", "Europe/Oslo", 60, 60.1939, 11.1004),
    ("HEL", "Helsinki-Vantaa Airport", "Helsinki", "FI", "Europe/Helsinki", 120, 60.3172, 24.9633),
    ("DUB", "Dublin Airport", "Dublin", "IE", "Europe/Dublin", 0, 53.4213, -6.2701),
    ("KEF", "Keflavik International Airport", "Reykjavik", "IS", "Atlantic/Reykjavik", 0, 63.9850, -22.6056),
    ("MLA", "Malta International Airport", "Valletta", "MT", "Europe/Malta", 60, 35.8575, 14.4775),
    ("LCA", "Larnaca International Airport", "Larnaca", "CY", "Asia/Nicosia", 120, 34.8751, 33.6249),
    # North America
    ("JFK", "John F. Kennedy International Airport", "New York", "US", "America/New_York", -300, 40.6413, -73.7781),
    ("LGA", "LaGuardia Airport", "New York", "US", "America/New_York", -300, 40.7772, -73.8726),
    ("EWR", "Newark Liberty International Airport", "Newark", "US", "America/New_York", -300, 40.6895, -74.1745),
    ("BOS", "Boston Logan International Airport", "Boston", "US", "America/New_York", -300, 42.3656, -71.0096),
    ("IAD", "Washington Dulles International Airport", "Washington", "US", "America/New_York", -300, 38.9531, -77.4565),
    ("DCA", "Ronald Reagan Washington National Airport", "Washington", "US", "America/New_York", -300, 38.8512, -77.0402),
    ("ATL", "Hartsfield-Jackson Atlanta International Airport", "Atlanta", "US", "America/New_York", -300, 33.6407, -84.4277),
    ("ORD", "O'Hare International Airport", "Chicago", "US", "America/Chicago", -360, 41.9742, -87.9073),
    ("MDW", "Chicago Midway International Airport", "Chicago", "US", "America/Chicago", -360, 41.7868, -87.7522),
    ("DFW", "Dallas/Fort Worth International Airport", "Dallas", "US", "America/Chicago", -360, 32.8998, -97.0403),
    ("IAH", "George Bush Intercontinental Airport", "Houston", "US", "America/Chicago", -360, 29.9902, -95.3368),
    ("AUS", "Austin-Bergstrom International Airport", "Austin", "US", "America/Chicago", -360, 30.1975, -97.6664),
    ("MSP", "Minneapolis-Saint Paul International Airport", "Minneapolis", "US", "America/Chicago", -360, 44.8820, -93.2218),
    ("LAX", "Los Angeles International Airport", "Los Angeles", "US", "America/Los_Angeles", -480, 33.9416, -118.4085),
    ("SFO", "San Francisco International Airport", "San Francisco", "US", "America/Los_Angeles", -480, 37.6213, -122.3790),
    ("SAN", "San Diego International Airport", "San Diego", "US", "America/Los_Angeles", -480, 32.7338, -117.1933),
    ("SEA", "Seattle-Tacoma International Airport", "Seattle", "US", "America/Los_Angeles", -480, 47.4502, -122.3088),
    ("PDX", "Portland International Airport", "Portland", "US", "America/Los_Angeles", -480, 45.5898, -122.5951),
    ("LAS", "Harry Reid International Airport", "Las Vegas", "US", "America/Los_Angeles", -480, 36.0840, -115.1537),
    ("DEN", "Denver International Airport", "Denver", "US", "America/Denver", -420, 39.8561, -104.6737),
    ("SLC", "Salt Lake City International Airport", "Salt Lake City", "US", "America/Denver", -420, 40.7899, -111.9791),
    ("PHX", "Phoenix Sky Harbor International Airport", "Phoenix", "US", "America/Phoenix", -420, 33.4342, -112.0116),
    ("MIA", "Miami International Airport", "Miami", "US", "America/New_York", -300, 25.7959, -80.2870),
    ("MCO", "Orlando International Airport", "Orlando", "US", "America/New_York", -300, 28.4312, -81.3081),
    ("FLL", "Fort Lauderdale-Hollywood International Airport", "Fort Lauderdale", "US", "America/New_York", -300, 26.0742, -80.1506),
    ("CLT", "Charlotte Douglas International Airport", "Charlotte", "US", "America/New_York", -300, 35.2144, -80.9473),
    ("DTW", "Detroit Metropolitan Wayne County Airport", "Detroit", "US", "America/Detroit", -300, 42.2162, -83.3554),
    ("HNL", "Daniel K. Inouye International Airport", "Honolulu", "US", "Pacific/Honolulu", -600, 21.3187, -157.9225),
    ("YYZ", "Toronto Pearson International Airport", "Toronto", "CA", "America/Toronto", -300, 43.6777, -79.6248),
    ("YVR", "Vancouver International Airport", "Vancouver", "CA", "America/Vancouver", -420, 49.1967, -123.1815),
    ("YUL", "Montreal-Trudeau International Airport", "Montreal", "CA", "America/Toronto", -300, 45.4706, -73.7408),
    ("YYC", "Calgary International Airport", "Calgary", "CA", "America/Edmonton", -360, 51.1139, -114.0203),
    ("YOW", "Ottawa Macdonald-Cartier International Airport", "Ottawa", "CA", "America/Toronto", -300, 45.3225, -75.6692),
    ("YEG", "Edmonton International Airport", "Edmonton", "CA", "America/Edmonton", -360, 53.3097, -113.5800),
    ("YHZ", "Halifax Stanfield International Airport", "Halifax", "CA", "America/Halifax", -240, 44.8808, -63.5086),
    ("MEX", "Mexico City International Airport", "Mexico City", "MX", "America/Mexico_City", -360, 19.4363, -99.0721),
    ("CUN", "Cancun International Airport", "Cancun", "MX", "America/Cancun", -300, 21.0365, -86.8771),
    ("GDL", "Guadalajara International Airport", "Guadalajara", "MX", "America/Mexico_City", -360, 20.5218, -103.3112),
    ("MTY", "Monterrey International Airport", "Monterrey", "MX", "America/Monterrey", -360, 25.7785, -100.1069),
    # South America
    ("GRU", "Sao Paulo-Guarulhos International Airport", "Sao Paulo", "BR", "America/Sao_Paulo", -180, -23.4356, -46.4731),
    ("CGH", "Sao Paulo/Congonhas Airport", "Sao Paulo", "BR", "America/Sao_Paulo", -180, -23.6210, -46.6559),
    ("GIG", "Rio de Janeiro-Galeao International Airport", "Rio de Janeiro", "BR", "America/Sao_Paulo", -180, -22.8090, -43.2506),
    ("BSB", "Brasilia International Airport", "Brasilia", "BR", "America/Sao_Paulo", -180, -15.8711, -47.9186),
    ("CNF", "Belo Horizonte/Confins International Airport", "Belo Horizonte", "BR", "America/Sao_Paulo", -180, -19.6244, -43.9719),
    ("EZE", "Ministro Pistarini International Airport", "Buenos Aires", "AR", "America/Argentina/Buenos_Aires", -180, -34.8222, -58.5358),
    ("AEP", "Aeroparque Jorge Newbery", "Buenos Aires", "AR", "America/Argentina/Buenos_Aires", -180, -34.5592, -58.4156),
    ("SCL", "Arturo Merino Benitez International Airport", "Santiago", "CL", "America/Santiago", -240, -33.3930, -70.7858),
    ("LIM", "Jorge Chavez International Airport", "Lima", "PE", "America/Lima", -300, -12.0219, -77.1143),
    ("CUZ", "Alejandro Velasco Astete International Airport", "Cusco", "PE", "America/Lima", -300, -13.5357, -71.9388),
    ("BOG", "El Dorado International Airport", "Bogota", "CO", "America/Bogota", -300, 4.7016, -74.1469),
    ("MDE", "Jose Maria Cordova International Airport", "Medellin", "CO", "America/Bogota", -300, 6.1645, -75.4231),
    # Africa
    ("CAI", "Cairo International Airport", "Cairo", "EG", "Africa/Cairo", 120, 30.1219, 31.4056),
    ("HRG", "Hurghada International Airport", "Hurghada", "EG", "Africa/Cairo", 120, 27.1783, 33.7994),
    ("SSH", "Sharm El Sheikh International Airport", "Sharm El Sheikh", "EG", "Africa/Cairo", 120, 27.9773, 34.3932),
    ("ADD", "Addis Ababa Bole International Airport", "Addis Ababa", "ET", "Africa/Addis_Ababa", 180, 8.9779, 38.7993),
    ("NBO", "Jomo Kenyatta International Airport", "Nairobi", "KE", "Africa/Nairobi", 180, -1.3192, 36.9278),
    ("MBA", "Moi International Airport", "Mombasa", "KE", "Africa/Nairobi", 180, -4.0348, 39.5942),
    ("DAR", "Julius Nyerere International Airport", "Dar es Salaam", "TZ", "Africa/Dar_es_Salaam", 180, -6.8781, 39.2026),
    ("ZNZ", "Abeid Amani Karume International Airport", "Zanzibar", "TZ", "Africa/Dar_es_Salaam", 180, -6.2220, 39.2249),
    ("LOS", "Murtala Muhammed International Airport", "Lagos", "NG", "Africa/Lagos", 60, 6.5774, 3.3212),
    ("ABV", "Nnamdi Azikiwe International Airport", "Abuja", "NG", "Africa/Lagos", 60, 9.0068, 7.2632),
    ("ACC", "Kotoka International Airport", "Accra", "GH", "Africa/Accra", 0, 5.6052, -0.1668),
    ("CMN", "Mohammed V International Airport", "Casablanca", "MA", "Africa/Casablanca", 0, 33.3675, -7.5899),
    ("RAK", "Marrakesh Menara Airport", "Marrakesh", "MA", "Africa/Casablanca", 0, 31.6069, -8.0363),
    ("JNB", "O. R. Tambo International Airport", "Johannesburg", "ZA", "Africa/Johannesburg", 120, -26.1367, 28.2411),
    ("CPT", "Cape Town International Airport", "Cape Town", "ZA", "Africa/Johannesburg", 120, -33.9648, 18.6017),
    ("DUR", "King Shaka International Airport", "Durban", "ZA", "Africa/Johannesburg", 120, -29.6144, 31.1197),
    ("MRU", "Sir Seewoosagur Ramgoolam International Airport", "Port Louis", "MU", "Indian/Mauritius", 240, -20.4302, 57.6836),
    # Oceania
    ("SYD", "Sydney Kingsford Smith Airport", "Sydney", "AU", "Australia/Sydney", 600, -33.9399, 151.1753),
    ("MEL", "Melbourne Airport", "Melbourne", "AU", "Australia/Melbourne", 600, -37.6690, 144.8410),
    ("BNE", "Brisbane Airport", "Brisbane", "AU", "Australia/Brisbane", 600, -27.3842, 153.1175),
    ("PER", "Perth Airport", "Perth", "AU", "Australia/Perth", 480, -31.9403, 115.9669),
    ("OOL", "Gold Coast Airport", "Gold Coast", "AU", "Australia/Brisbane", 600, -28.0167, 153.4000),
    ("CNS", "Cairns Airport", "Cairns", "AU", "Australia/Brisbane", 600, -16.8858, 145.7553),
    ("ADL", "Adelaide Airport", "Adelaide", "AU", "Australia/Adelaide", 570, -34.9450, 138.5306),
    ("HBA", "Hobart Airport", "Hobart", "AU", "Australia/Hobart", 600, -42.8361, 147.5033),
    ("DRW", "Darwin International Airport", "Darwin", "AU", "Australia/Darwin", 570, -12.4147, 130.8767),
    ("AKL", "Auckland Airport", "Auckland", "NZ", "Pacific/Auckland", 720, -37.0082, 174.7850),
    ("CHC", "Christchurch International Airport", "Christchurch", "NZ", "Pacific/Auckland", 720, -43.4894, 172.5320),
    ("WLG", "Wellington International Airport", "Wellington", "NZ", "Pacific/Auckland", 720, -41.3272, 174.8052),
)
# fmt: on

# ---------------------------------------------------------------------------
# Slugs / search folding
# ---------------------------------------------------------------------------


def _fold(value: str) -> str:
    text = unicodedata.normalize("NFKD", value)
    text = "".join(char for char in text if not unicodedata.combining(char))
    text = text.replace("'", "").replace("\u2019", "")
    text = re.sub(r"[^a-z0-9]+", " ", text.lower())
    return " ".join(text.split())


def _slugify(value: str) -> str:
    return _fold(value).replace(" ", "-")


def city_id_for(city: str, country_code: str) -> str:
    return f"{country_code.lower()}-{_slugify(city)}"


# ---------------------------------------------------------------------------
# Airports master
# ---------------------------------------------------------------------------

AIRPORTS: tuple[dict[str, Any], ...] = tuple(
    {
        "code": code,
        "name": name,
        "city": city,
        "cityCode": city_id_for(city, country_code),
        "country": _COUNTRY_BY_CODE[country_code]["name"],
        "countryCode": country_code,
        "domestic": country_code == "BD",
        "lat": lat,
        "lon": lon,
        "timezone": timezone,
        "utcOffsetMinutes": offset,
        "type": "airport",
        "isSelectable": True,
        "updatedAt": CATALOG_UPDATED_AT,
    }
    for code, name, city, country_code, timezone, offset, lat, lon in _AIRPORT_ROWS
)

_AIRPORT_BY_CODE: dict[str, dict[str, Any]] = {airport["code"]: airport for airport in AIRPORTS}

# Popular defaults, in the order they should be suggested when the query is blank.
POPULAR_AIRPORT_CODES: tuple[str, ...] = (
    "DAC",
    "CXB",
    "DXB",
    "KUL",
    "LHR",
    "SIN",
    "BKK",
    "DEL",
    "DOH",
    "IST",
    "AUH",
)
_POPULAR_RANK: dict[str, int] = {code: index for index, code in enumerate(POPULAR_AIRPORT_CODES)}

# Alternate names, old spellings and Bangla names for autocomplete. Keys are
# IATA codes; values are searched in addition to code, airport name, city and
# country.
AIRPORT_ALIASES: dict[str, tuple[str, ...]] = {
    "DAC": ("Dacca", "Zia International", "ঢাকা"),
    "CXB": ("Coxs Bazar", "কক্সবাজার"),
    "CGP": ("Chittagong", "চট্টগ্রাম"),
    "ZYL": ("সিলেট",),
    "JSR": ("Jessore", "যশোর"),
    "BZL": ("Barisal", "বরিশাল"),
    "SPD": ("সৈয়দপুর",),
    "RJH": ("রাজশাহী",),
    "DEL": ("New Delhi",),
    "BOM": ("Bombay",),
    "CCU": ("Calcutta",),
    "MAA": ("Madras",),
    "BLR": ("Bangalore",),
    "COK": ("Cochin", "Ernakulam"),
    "TRV": ("Trivandrum",),
    "PNQ": ("Poona",),
    "VNS": ("Banaras", "Benares"),
    "GOI": ("Panaji", "Dabolim"),
    "KTM": ("Katmandu",),
    "MLE": ("Male", "Male Island"),
    "PBH": ("Thimphu",),
    "RGN": ("Rangoon",),
    "KUL": ("KL", "Kuala Lumpur International"),
    "SIN": ("Changi",),
    "BKK": ("Suvarnabhumi",),
    "DMK": ("Don Muang",),
    "CGK": ("Jakarta Soekarno Hatta",),
    "DPS": ("Bali", "Denpasar Bali"),
    "SGN": ("Saigon",),
    "HAN": ("Hanoi Noi Bai",),
    "PEK": ("Peking", "Beijing Capital"),
    "PKX": ("Beijing Daxing",),
    "CAN": ("Canton",),
    "CTU": ("Chengdu Shuangliu",),
    "TFU": ("Chengdu Tianfu",),
    "TPE": ("Taipei Taoyuan",),
    "NRT": ("Narita", "Tokyo Narita"),
    "HND": ("Haneda", "Tokyo Haneda"),
    "KIX": ("Osaka Kansai",),
    "ITM": ("Osaka Itami",),
    "ICN": ("Incheon", "Seoul Incheon"),
    "DXB": ("Dubai International",),
    "DWC": ("Dubai World Central", "Al Maktoum"),
    "AUH": ("Abu Dhabi International",),
    "DOH": ("Doha Hamad",),
    "JED": ("Jeddah King Abdulaziz",),
    "IST": ("Istanbul Havalimani",),
    "SAW": ("Sabiha Gokcen",),
    "TLV": ("Tel Aviv Ben Gurion",),
    "LHR": ("London Heathrow",),
    "LGW": ("London Gatwick",),
    "STN": ("London Stansted",),
    "CDG": ("Paris Charles de Gaulle", "Roissy"),
    "ORY": ("Paris Orly",),
    "AMS": ("Schiphol",),
    "FRA": ("Frankfurt am Main",),
    "VIE": ("Wien",),
    "MAD": ("Barajas",),
    "FCO": ("Rome Fiumicino",),
    "MXP": ("Milan Malpensa",),
    "WAW": ("Warszawa",),
    "PRG": ("Prague Ruzyne",),
    "CPH": ("Kobenhavn", "Kastrup"),
    "ARN": ("Stockholm Arlanda",),
    "OSL": ("Oslo Gardermoen",),
    "HEL": ("Helsinki Vantaa",),
    "KEF": ("Keflavik",),
    "JFK": ("New York Kennedy", "John F Kennedy", "NYC"),
    "EWR": ("Newark Liberty",),
    "LGA": ("New York LaGuardia",),
    "IAD": ("Dulles",),
    "DCA": ("Reagan National",),
    "ORD": ("Chicago O'Hare",),
    "MDW": ("Chicago Midway",),
    "DFW": ("Dallas Fort Worth",),
    "IAH": ("Houston Intercontinental",),
    "LAX": ("Los Angeles",),
    "SFO": ("San Francisco",),
    "LAS": ("Las Vegas",),
    "MCO": ("Orlando",),
    "HNL": ("Honolulu",),
    "YYZ": ("Toronto Pearson",),
    "YVR": ("Vancouver",),
    "YUL": ("Montreal",),
    "MEX": ("Mexico City",),
    "CUN": ("Cancun",),
    "GRU": ("Sao Paulo Guarulhos", "SAO"),
    "GIG": ("Rio de Janeiro",),
    "EZE": ("Buenos Aires Ezeiza", "BUE"),
    "LIM": ("Lima",),
    "BOG": ("Bogota",),
    "CAI": ("Cairo",),
    "NBO": ("Nairobi",),
    "LOS": ("Lagos",),
    "JNB": ("Johannesburg",),
    "CPT": ("Cape Town",),
    "SYD": ("Sydney",),
    "MEL": ("Melbourne",),
    "BNE": ("Brisbane",),
    "PER": ("Perth",),
    "AKL": ("Auckland",),
}

# Additional IATA metropolitan area codes / common names used by autocomplete.
AIRPORT_ALIASES.update(
    {
        "LHR": ("London Heathrow", "LON"),
        "CDG": ("Paris Charles de Gaulle", "Roissy", "PAR"),
        "FCO": ("Rome Fiumicino", "ROM"),
        "HND": ("Haneda", "Tokyo Haneda", "TYO"),
        "KIX": ("Osaka Kansai", "OSA"),
        "SVO": ("Moscow Sheremetyevo", "MOW"),
        "ICN": ("Incheon", "Seoul Incheon", "SEL"),
        "CGK": ("Jakarta Soekarno Hatta", "JKT"),
    }
)

COUNTRY_ALIASES: dict[str, tuple[str, ...]] = {
    "TR": ("Turkey",),
    "CZ": ("Czech Republic",),
    "AE": ("UAE", "Emirates"),
    "GB": ("UK", "Britain", "England"),
    "US": ("USA", "United States of America"),
    "KR": ("Korea", "Republic of Korea"),
    "VN": ("Viet Nam",),
    "MM": ("Burma",),
    "LA": ("Lao",),
    "IR": ("Persia",),
    "RU": ("Russian Federation",),
    "TW": ("Chinese Taipei",),
}


def get_airport(code: str) -> dict[str, Any] | None:
    """Return one airport by IATA code (case-insensitive), or ``None``."""
    return _AIRPORT_BY_CODE.get((code or "").strip().upper())


# ---------------------------------------------------------------------------
# City groups
# ---------------------------------------------------------------------------

# Primary hub per multi-airport city. The hub is always listed first in
# ``airportCodes`` and nested ``airports`` so city-level selection resolves to
# the major airport (e.g. DXB for Dubai, BKK for Bangkok, LHR for London).
PRIMARY_AIRPORT_BY_CITY: dict[str, str] = {
    "ae-dubai": "DXB",
    "ar-buenos-aires": "EZE",
    "br-sao-paulo": "GRU",
    "cn-beijing": "PEK",
    "cn-chengdu": "CTU",
    "cn-shanghai": "PVG",
    "fr-paris": "CDG",
    "gb-london": "LHR",
    "it-milan": "MXP",
    "jp-osaka": "KIX",
    "jp-tokyo": "HND",
    "kr-seoul": "ICN",
    "ru-moscow": "SVO",
    "th-bangkok": "BKK",
    "tr-istanbul": "IST",
    "us-chicago": "ORD",
    "us-new-york": "JFK",
    "us-washington": "IAD",
}

_city_nodes: dict[str, dict[str, Any]] = {}
for _airport in AIRPORTS:
    _city_id = _airport["cityCode"]
    _node = _city_nodes.get(_city_id)
    if _node is None:
        _node = {
            "id": _city_id,
            "city": _airport["city"],
            "country": _airport["country"],
            "countryCode": _airport["countryCode"],
            "airportCodes": [],
            "airportCount": 0,
            "isSelectable": True,
        }
        _city_nodes[_city_id] = _node
    _node["airportCodes"].append(_airport["code"])

for _city_id, _node in _city_nodes.items():
    _primary = PRIMARY_AIRPORT_BY_CITY.get(_city_id, _node["airportCodes"][0])
    _node["airportCount"] = len(_node["airportCodes"])
    _node["airportCodes"] = tuple(
        sorted(_node["airportCodes"], key=lambda code, primary=_primary: (code != primary, code))
    )
    _node["primaryCode"] = _node["airportCodes"][0]

# City node id -> lowest popular rank among its airports (None when not popular).
_CITY_POPULAR_RANK: dict[str, int] = {}
for _city_id, _node in _city_nodes.items():
    _ranks = [_POPULAR_RANK[code] for code in _node["airportCodes"] if code in _POPULAR_RANK]
    if _ranks:
        _CITY_POPULAR_RANK[_city_id] = min(_ranks)

CITIES: tuple[dict[str, Any], ...] = tuple(_city_nodes[city_id] for city_id in sorted(_city_nodes))

_CITY_BY_ID: dict[str, dict[str, Any]] = {node["id"]: node for node in CITIES}

# Precomputed search tokens and fold strings per city (airport code, names,
# aliases, city, country).
_CITY_SEARCH_TOKENS: dict[str, tuple[str, ...]] = {}
_CITY_AIRPORTS: dict[str, tuple[dict[str, Any], ...]] = {}
_CITY_FOLD: dict[str, str] = {}
for _node in CITIES:
    _tokens: set[str] = set()
    _tokens.update(_fold(_node["city"]).split())
    _tokens.update(_fold(_node["country"]).split())
    _tokens.add(_node["countryCode"].lower())
    _tokens.add(_COUNTRY_BY_CODE[_node["countryCode"]]["iso3"].lower())
    for _alias in COUNTRY_ALIASES.get(_node["countryCode"], ()):
        _tokens.update(_fold(_alias).split())
    _airports: list[dict[str, Any]] = []
    for _code in _node["airportCodes"]:
        _airport = _AIRPORT_BY_CODE[_code]
        _airports.append(_airport)
        _tokens.add(_code.lower())
        _tokens.update(_fold(_airport["name"]).split())
        for _alias in AIRPORT_ALIASES.get(_code, ()):
            _tokens.update(_fold(_alias).split())
    _CITY_SEARCH_TOKENS[_node["id"]] = tuple(sorted(_tokens))
    _CITY_AIRPORTS[_node["id"]] = tuple(_airports)
    _CITY_FOLD[_node["id"]] = _fold(_node["city"])


def _resolve_country_code(country: str | None) -> str | None:
    """Accept an ISO2 code, ISO3 code or country name; return ISO2 or None."""
    if not country:
        return None
    raw = country.strip()
    if not raw:
        return None
    upper = raw.upper()
    if upper in _COUNTRY_BY_CODE:
        return upper
    folded = _fold(raw)
    for item in COUNTRIES:
        if folded in {_fold(item["name"]), item["iso3"].lower()}:
            return item["code"]
    return None


def _query_tokens(query: str) -> tuple[str, ...]:
    return tuple(token for token in _fold(query).split() if token)


def _tokens_match(haystack: tuple[str, ...], needles: tuple[str, ...]) -> bool:
    if not needles:
        return False
    return all(any(token.startswith(needle) for token in haystack) for needle in needles)


def list_cities(
    query: str = "",
    country: str | None = None,
    limit: int | None = None,
) -> tuple[list[dict[str, Any]], int]:
    """Ranked city groups for autocomplete.

    Tiers: 0 popular city, 1 exact IATA code, 2 city starts with query,
    3 everything else (name/alias/country/airport-name match). Every matching
    city carries its nested airport records.
    """
    needles = _query_tokens(query)
    country_code = _resolve_country_code(country)
    country_filter = bool(country and country.strip())
    ranked: list[tuple[tuple[Any, ...], dict[str, Any]]] = []

    for node in CITIES:
        if country_filter and node["countryCode"] != country_code:
            continue
        tokens = _CITY_SEARCH_TOKENS[node["id"]]
        if needles and not all(
            any(token.startswith(needle) for token in tokens) for needle in needles
        ):
            continue
        popular_rank = _CITY_POPULAR_RANK.get(node["id"])
        folded_city = _CITY_FOLD[node["id"]]

        if not needles:
            tier = 0 if popular_rank is not None else 3
        elif popular_rank is not None:
            tier = 0
        elif len(needles) == 1 and any(
            airport["code"].lower() == needles[0] for airport in _CITY_AIRPORTS[node["id"]]
        ):
            tier = 1
        elif folded_city.startswith(" ".join(needles)):
            tier = 2
        else:
            tier = 3

        sort_key = (
            tier,
            popular_rank if popular_rank is not None else 999,
            folded_city,
            node["id"],
        )
        result = {
            "id": node["id"],
            "city": node["city"],
            "country": node["country"],
            "countryCode": node["countryCode"],
            "airportCodes": list(node["airportCodes"]),
            "primaryCode": node["primaryCode"],
            "airportCount": node["airportCount"],
            "isSelectable": True,
            "isPopular": popular_rank is not None,
            "airports": [dict(airport) for airport in _CITY_AIRPORTS[node["id"]]],
        }
        ranked.append((sort_key, result))

    ranked.sort(key=lambda item: item[0])
    total = len(ranked)
    items = [item[1] for item in ranked]
    if limit is not None:
        items = items[: max(0, limit)]
    return items, total


# ---------------------------------------------------------------------------
# Countries
# ---------------------------------------------------------------------------

_AIRPORT_COUNTS: Counter[str] = Counter(airport["countryCode"] for airport in AIRPORTS)


def _country_order(item: dict[str, str]) -> tuple[int, str]:
    return (0 if item["code"] == "BD" else 1, _fold(item["name"]))


def list_countries() -> list[dict[str, Any]]:
    """Travel countries that have at least one airport in this master."""
    rows = []
    for country in COUNTRIES:
        count = _AIRPORT_COUNTS.get(country["code"], 0)
        if not count:
            continue
        rows.append(
            {
                "code": country["code"],
                "name": country["name"],
                "region": country["region"],
                "airportCount": count,
            }
        )
    rows.sort(key=_country_order)
    return rows


# ---------------------------------------------------------------------------
# Snapshot
# ---------------------------------------------------------------------------

_ETAG_DIGEST = hashlib.sha256(
    "|".join(airport["code"] for airport in AIRPORTS).encode("utf-8")
).hexdigest()[:12]
CATALOG_ETAG = f'"uddol-catalog-{CATALOG_VERSION}-{_ETAG_DIGEST}"'


def catalog_etag() -> str:
    return CATALOG_ETAG


def catalog_snapshot(since: str | None = None) -> dict[str, Any]:
    """Versioned bulk airport payload.

    ``since`` equal to the current version, date or ``updatedAt`` means the
    caller is already current and receives an empty ``airports`` array.
    """
    current_markers = {CATALOG_VERSION, CATALOG_DATE, CATALOG_UPDATED_AT}
    stale_since = (since or "").strip()
    airports = [] if stale_since in current_markers else [dict(airport) for airport in AIRPORTS]
    return {
        "version": CATALOG_VERSION,
        "updatedAt": CATALOG_UPDATED_AT,
        "airports": airports,
    }


# ---------------------------------------------------------------------------
# Signup geo data
# ---------------------------------------------------------------------------

# Bangladesh: 8 divisions and their 64 districts. Names are kept uppercase to
# match the registration form's existing division/district payloads.
BD_DIVISIONS: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "DHAKA",
        (
            "DHAKA",
            "GAZIPUR",
            "NARAYANGANJ",
            "NARSINGDI",
            "MANIKGANJ",
            "MUNSHIGANJ",
            "TANGAIL",
            "KISHOREGANJ",
            "FARIDPUR",
            "GOPALGANJ",
            "MADARIPUR",
            "RAJBARI",
            "SHARIATPUR",
        ),
    ),
    (
        "CHATTOGRAM",
        (
            "CHATTOGRAM",
            "COX'S BAZAR",
            "CUMILLA",
            "BRAHMANBARIA",
            "CHANDPUR",
            "FENI",
            "LAKSHMIPUR",
            "NOAKHALI",
            "BANDARBAN",
            "KHAGRACHHARI",
            "RANGAMATI",
        ),
    ),
    (
        "RAJSHAHI",
        (
            "RAJSHAHI",
            "BOGURA",
            "PABNA",
            "SIRAJGANJ",
            "NAOGAON",
            "NATORE",
            "JOYPURHAT",
            "CHAPAINAWABGANJ",
        ),
    ),
    (
        "KHULNA",
        (
            "KHULNA",
            "JASHORE",
            "SATKHIRA",
            "BAGERHAT",
            "JHENAIDAH",
            "MAGURA",
            "NARAIL",
            "KUSHTIA",
            "CHUADANGA",
            "MEHERPUR",
        ),
    ),
    (
        "BARISHAL",
        (
            "BARISHAL",
            "PATUAKHALI",
            "BHOLA",
            "PIROJPUR",
            "BARGUNA",
            "JHALOKATI",
        ),
    ),
    (
        "SYLHET",
        (
            "SYLHET",
            "MOULVIBAZAR",
            "HABIGANJ",
            "SUNAMGANJ",
        ),
    ),
    (
        "RANGPUR",
        (
            "RANGPUR",
            "DINAJPUR",
            "THAKURGAON",
            "PANCHAGARH",
            "NILPHAMARI",
            "LALMONIRHAT",
            "KURIGRAM",
            "GAIBANDHA",
        ),
    ),
    (
        "MYMENSINGH",
        (
            "MYMENSINGH",
            "JAMALPUR",
            "NETROKONA",
            "SHERPUR",
        ),
    ),
)

# Extra well-known cities beyond the airport cities in this master. Every
# airport city is included automatically below.
_EXTRA_CITIES: dict[str, tuple[str, ...]] = {
    "IN": (
        "Agra",
        "Dehradun",
        "Jammu",
        "Jodhpur",
        "Pondicherry",
        "Raipur",
        "Ranchi",
        "Shimla",
        "Surat",
        "Udaipur",
    ),
    "PK": ("Faisalabad", "Multan", "Peshawar", "Quetta", "Rawalpindi"),
    "NP": ("Bhaktapur", "Biratnagar", "Lalitpur"),
    "LK": ("Galle", "Jaffna", "Kandy", "Negombo"),
    "BT": ("Thimphu",),
    "MM": ("Naypyidaw",),
    "TH": ("Ayutthaya", "Chiang Rai", "Koh Samui", "Krabi", "Pattaya"),
    "MY": ("Johor Bahru", "Kuantan", "Malacca"),
    "ID": ("Bandung", "Batam", "Palembang", "Semarang", "Yogyakarta"),
    "PH": ("Bacolod", "Cagayan de Oro", "Clark", "Iloilo", "Puerto Princesa"),
    "VN": ("Can Tho", "Haiphong", "Hue", "Nha Trang"),
    "KH": ("Siem Reap", "Sihanoukville"),
    "LA": ("Luang Prabang",),
    "TW": ("Taichung", "Tainan"),
    "CN": (
        "Changsha",
        "Dalian",
        "Fuzhou",
        "Guiyang",
        "Harbin",
        "Jinan",
        "Lhasa",
        "Nanning",
        "Qingdao",
        "Suzhou",
        "Urumqi",
        "Zhengzhou",
    ),
    "JP": ("Hiroshima", "Kanazawa", "Kobe", "Kyoto", "Nagasaki", "Sendai"),
    "KR": ("Daegu", "Daejeon", "Gwangju", "Incheon"),
    "AE": ("Ajman", "Al Ain", "Fujairah", "Ras Al Khaimah"),
    "SA": ("Abha", "Mecca", "Taif", "Tabuk"),
    "TR": ("Adana", "Bodrum", "Bursa", "Gaziantep", "Konya"),
    "GB": (
        "Belfast",
        "Bristol",
        "Cambridge",
        "Cardiff",
        "Glasgow",
        "Leeds",
        "Liverpool",
        "Newcastle",
        "Oxford",
    ),
    "FR": ("Bordeaux", "Lille", "Nantes", "Strasbourg", "Toulouse"),
    "DE": ("Dresden", "Hannover", "Leipzig", "Nuremberg"),
    "ES": ("Alicante", "Bilbao", "Ibiza", "Seville", "Valencia"),
    "IT": ("Bari", "Bologna", "Florence", "Palermo", "Pisa", "Turin"),
    "US": (
        "Anchorage",
        "Cleveland",
        "Columbus",
        "Indianapolis",
        "Kansas City",
        "Milwaukee",
        "Nashville",
        "New Orleans",
        "Oakland",
        "Philadelphia",
        "Pittsburgh",
        "Raleigh",
        "Sacramento",
        "Saint Louis",
        "San Jose",
        "Tampa",
    ),
    "CA": ("Quebec City", "Victoria", "Winnipeg"),
    "MX": ("Los Cabos", "Merida", "Oaxaca", "Puerto Vallarta", "Tijuana"),
    "BR": (
        "Curitiba",
        "Florianopolis",
        "Fortaleza",
        "Manaus",
        "Porto Alegre",
        "Recife",
        "Salvador",
    ),
    "EG": ("Alexandria", "Aswan", "Luxor", "Marsa Alam"),
    "KE": ("Eldoret", "Kisumu", "Nakuru"),
    "TZ": ("Arusha", "Dodoma", "Mwanza"),
    "NG": ("Ibadan", "Kano", "Port Harcourt"),
    "ZA": ("Bloemfontein", "Port Elizabeth", "Pretoria"),
    "AU": ("Canberra", "Newcastle", "Sunshine Coast", "Townsville"),
}

_geo_cities_by_country: dict[str, list[dict[str, str]]] = {}


def _bd_geo_cities() -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    seen: set[str] = set()
    for division, _districts in BD_DIVISIONS:
        city_id = f"bd-division-{_slugify(division)}"
        if city_id in seen:
            continue
        seen.add(city_id)
        rows.append({"id": city_id, "name": division, "countryCode": "BD"})
    for _division, districts in BD_DIVISIONS:
        for district in districts:
            city_id = f"bd-{_slugify(district)}"
            if city_id in seen:
                continue
            seen.add(city_id)
            rows.append({"id": city_id, "name": district, "countryCode": "BD"})
    return rows


_geo_cities_by_country["BD"] = _bd_geo_cities()

for _country_code in _COUNTRY_BY_CODE:
    if _country_code == "BD":
        continue
    _rows: list[dict[str, str]] = []
    _seen_ids: set[str] = set()
    _seen_names: set[str] = set()
    _names: list[str] = [node["city"] for node in CITIES if node["countryCode"] == _country_code]
    _names.extend(_EXTRA_CITIES.get(_country_code, ()))
    for _name in _names:
        _city_id = city_id_for(_name, _country_code)
        if _city_id in _seen_ids:
            continue
        _folded = _fold(_name)
        if _folded in _seen_names:
            continue
        _seen_ids.add(_city_id)
        _seen_names.add(_folded)
        _rows.append({"id": _city_id, "name": _name, "countryCode": _country_code})
    _rows.sort(key=lambda row: _fold(row["name"]))
    _geo_cities_by_country[_country_code] = _rows

GEO_CITIES: dict[str, tuple[dict[str, str], ...]] = {
    code: tuple(rows) for code, rows in _geo_cities_by_country.items()
}

GEO_COUNTRIES: tuple[dict[str, str], ...] = tuple(
    {
        "code": country["code"],
        "name": country["name"],
        "iso3": country["iso3"],
        "dialCode": country["dialCode"],
    }
    for country in COUNTRIES
)

_GEO_COUNTRY_TOKENS: dict[str, tuple[str, ...]] = {}
for _country in GEO_COUNTRIES:
    _keys = set(_fold(_country["name"]).split())
    _keys.add(_country["code"].lower())
    _keys.add(_country["iso3"].lower())
    _keys.update(_fold(_country["dialCode"]).split())
    for _alias in COUNTRY_ALIASES.get(_country["code"], ()):
        _keys.update(_fold(_alias).split())
    _GEO_COUNTRY_TOKENS[_country["code"]] = tuple(sorted(_keys))


def list_geo_countries(query: str = "") -> list[dict[str, str]]:
    """Signup country list: ``{code,name,iso3,dialCode}`` (BD first)."""
    needles = _query_tokens(query)
    rows = []
    for country in GEO_COUNTRIES:
        if needles and not _tokens_match(_GEO_COUNTRY_TOKENS[country["code"]], needles):
            continue
        rows.append(dict(country))
    rows.sort(key=lambda item: (0 if item["code"] == "BD" else 1, _fold(item["name"])))
    return rows


def list_geo_cities(country_code: str = "BD", query: str = "") -> list[dict[str, str]]:
    """Signup city list for a country; default Bangladesh (8 divisions + 64 districts)."""
    code = (country_code or "BD").strip().upper()
    rows = GEO_CITIES.get(code, ())
    needles = _query_tokens(query)
    if not needles:
        return [dict(row) for row in rows]
    return [dict(row) for row in rows if _tokens_match(tuple(_fold(row["name"]).split()), needles)]


def catalog_counts() -> dict[str, int]:
    """Small integrity summary used by tests and /api/meta wiring."""
    return {
        "airports": len(AIRPORTS),
        "cities": len(CITIES),
        "countries": len(COUNTRIES),
        "geoCountries": len(GEO_COUNTRIES),
        "geoBdCities": len(GEO_CITIES.get("BD", ())),
        "bdDistricts": sum(len(districts) for _division, districts in BD_DIVISIONS),
        "bdDivisions": len(BD_DIVISIONS),
    }


__all__ = [
    "AIRPORT_ALIASES",
    "AIRPORTS",
    "BD_DIVISIONS",
    "CATALOG_DATE",
    "CATALOG_ETAG",
    "CATALOG_UPDATED_AT",
    "CATALOG_VERSION",
    "CITIES",
    "COUNTRIES",
    "COUNTRY_ALIASES",
    "GEO_CITIES",
    "GEO_COUNTRIES",
    "POPULAR_AIRPORT_CODES",
    "PRIMARY_AIRPORT_BY_CITY",
    "catalog_counts",
    "catalog_etag",
    "catalog_snapshot",
    "city_id_for",
    "get_airport",
    "list_cities",
    "list_countries",
    "list_geo_cities",
    "list_geo_countries",
]
