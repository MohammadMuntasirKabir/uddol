"""Uddol-owned sample inventory for the stays, tours/Umrah and visa verticals.

Every record here is original editorial copy with indicative BDT pricing. The
module never calls an upstream provider; responses are labelled ``sampleData``
so the UI can distinguish them from live inventory.
"""

from __future__ import annotations

import unicodedata
from collections import OrderedDict
from datetime import UTC, datetime
from threading import Lock
from typing import Any

CURRENCY = "BDT"
SAMPLE_DATA = True
MAX_INQUIRIES = 500


def _money(amount: int) -> dict[str, Any]:
    return {"amount": int(amount), "currency": CURRENCY}


# ---------------------------------------------------------------------------
# Hotels / stays
# ---------------------------------------------------------------------------


def _room(
    room_id: str,
    name: str,
    description: str,
    max_guests: int,
    price: int,
    *,
    breakfast: bool,
    refundable: bool,
) -> dict[str, Any]:
    return {
        "id": room_id,
        "name": name,
        "description": description,
        "maxGuests": max_guests,
        "price": _money(price),
        "breakfastIncluded": breakfast,
        "refundable": refundable,
    }


def _hotel(
    *,
    hotel_id: str,
    title: str,
    city: str,
    address: str,
    rating: float,
    review_count: int,
    amenities: list[str],
    description: str,
    check_in: str,
    check_out: str,
    cancellation: str,
    tags: list[str],
    rooms: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "id": hotel_id,
        "kind": "hotel",
        "title": title,
        "city": city,
        "country": "Bangladesh",
        "address": address,
        "rating": rating,
        "reviewCount": review_count,
        "amenities": list(amenities),
        "description": description,
        "policies": {
            "checkIn": check_in,
            "checkOut": check_out,
            "cancellation": cancellation,
        },
        "tags": list(tags),
        "rooms": rooms,
    }


_FREE_48H = (
    "Free cancellation up to 48 hours before check-in; cancellations inside 48 hours "
    "are charged one night."
)
_FREE_72H = (
    "Free cancellation up to 72 hours before check-in; later cancellations are charged "
    "the first night plus tax."
)
_NON_REFUNDABLE = (
    "Non-refundable rate. Date changes are subject to availability and a BDT 1,000 amendment fee."
)

HOTELS: list[dict[str, Any]] = [
    _hotel(
        hotel_id="hotel-sagar-nirmal-bay",
        title="Sagar Nirmal Bay Resort",
        city="Cox's Bazar",
        address="Marine Drive Road, Kolatoli, Cox's Bazar 4700",
        rating=4.7,
        review_count=412,
        amenities=[
            "Beachfront access",
            "Outdoor pool",
            "Airport pickup",
            "Sea-view restaurant",
            "Free Wi-Fi",
            "Family rooms",
        ],
        description=(
            "A calm beachfront resort at the quieter end of Kolatoli, built around a "
            "palm-lined courtyard and a sea-facing pool. Rooms are airy, breakfast is "
            "generous, and the Marine Drive is a two-minute walk from the gate."
        ),
        check_in="14:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["Beachfront", "Family friendly", "Pool"],
        rooms=[
            _room(
                "snb-deluxe-sea",
                "Deluxe Sea View Room",
                "King bed, private balcony and direct views of the Bay of Bengal.",
                2,
                6800,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "snb-family-suite",
                "Family Sea Breeze Suite",
                "Two connected bedrooms with a shared lounge for up to four guests.",
                4,
                11200,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "snb-garden-cabin",
                "Garden Economy Cabin",
                "Compact twin room opening onto the coconut garden; best value for short stays.",
                2,
                4900,
                breakfast=False,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-inani-palm-grove",
        title="Inani Palm Grove Cottages",
        city="Cox's Bazar",
        address="Inani Beach Road, Ukhia, Cox's Bazar 4750",
        rating=4.4,
        review_count=286,
        amenities=[
            "Beach access",
            "Garden cottages",
            "Breakfast",
            "Free parking",
            "Bonfire evenings",
            "Pet friendly",
        ],
        description=(
            "Coconut-wood cottages set back from Inani's coral beach, with hammocks on "
            "every porch and a small kitchen that cooks the catch of the day. A good fit "
            "for couples and slow weekends."
        ),
        check_in="13:00",
        check_out="11:00",
        cancellation=_FREE_72H,
        tags=["Beach", "Cottages", "Quiet"],
        rooms=[
            _room(
                "ipg-garden-cottage",
                "Garden Cottage",
                "Detached cottage with a queen bed and an outdoor shower.",
                2,
                4200,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "ipg-family-cottage",
                "Family Beach Cottage",
                "Two-bedroom cottage with a shaded veranda, sleeping four.",
                4,
                7100,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "ipg-honeymoon-nest",
                "Honeymoon Nest",
                "Private cottage with plunge pool and candlelit dinner on request.",
                2,
                8800,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-himchhari-hillside",
        title="Himchhari Hillside Retreat",
        city="Cox's Bazar",
        address="Himchhari Road, Chokoria, Cox's Bazar 4740",
        rating=4.3,
        review_count=198,
        amenities=[
            "Hill-view terrace",
            "Restaurant",
            "Airport transfer",
            "Free Wi-Fi",
            "Trekking desk",
        ],
        description=(
            "Perched on a wooded slope above Himchhari waterfall, this retreat trades "
            "beach noise for birdsong and a long view of the coastline. Sunset from the "
            "terrace is the main event."
        ),
        check_in="14:00",
        check_out="12:00",
        cancellation=_FREE_48H,
        tags=["Hills", "Couples", "Sunset"],
        rooms=[
            _room(
                "hhc-forest-double",
                "Forest View Double",
                "Queen room facing the forest canopy with a shared balcony.",
                2,
                3600,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "hhc-ridge-suite",
                "Ridge Suite",
                "Corner suite with a wraparound balcony and a soaking tub.",
                3,
                6200,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "hhc-bunk-room",
                "Bunk Room",
                "Four-bunk room for friends travelling together, with a shared bath.",
                4,
                5100,
                breakfast=False,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-kolatoli-seabreeze",
        title="Kolatoli Seabreeze Suites",
        city="Cox's Bazar",
        address="Kolatoli Beach Road, Cox's Bazar 4700",
        rating=4.5,
        review_count=341,
        amenities=[
            "Beachfront",
            "Rooftop cafe",
            "Spa",
            "Airport transfer",
            "Free Wi-Fi",
            "Laundry",
        ],
        description=(
            "A modern seafront block with spacious suites, a rooftop cafe and direct "
            "access to Kolatoli beach. Popular with families who want lift access and "
            "room service."
        ),
        check_in="14:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["Beachfront", "Suites", "Spa"],
        rooms=[
            _room(
                "kss-deluxe-twin",
                "Deluxe Twin Room",
                "Two single beds with a partial sea view and rain shower.",
                3,
                5600,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "kss-executive-sea",
                "Executive Sea-Front Suite",
                "Separate living area, king bed and a full-width balcony over the beach.",
                3,
                9800,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "kss-premium-family",
                "Premium Family Room",
                "King and bunk beds with a sea-facing window, sleeping four.",
                4,
                7600,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-uttara-orchid",
        title="Uttara Orchid Business Hotel",
        city="Dhaka",
        address="House 12, Road 7, Uttara Sector 4, Dhaka 1230",
        rating=4.2,
        review_count=520,
        amenities=[
            "Business centre",
            "Meeting rooms",
            "Buffet breakfast",
            "Airport pickup",
            "Gym",
            "Free Wi-Fi",
        ],
        description=(
            "A mid-size business hotel ten minutes from Hazrat Shahjalal International "
            "Airport, with compact rooms, a reliable breakfast buffet and a 24-hour "
            "front desk for late flights."
        ),
        check_in="12:00",
        check_out="12:00",
        cancellation=_FREE_48H,
        tags=["Business", "Airport", "Breakfast"],
        rooms=[
            _room(
                "uob-standard-queen",
                "Standard Queen Room",
                "Queen bed, work desk and blackout curtains for jet-lagged arrivals.",
                2,
                4500,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "uob-executive-king",
                "Executive King Room",
                "Larger corner room with a lounge chair, minibar and airport shuttle credit.",
                2,
                6400,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "uob-business-twin",
                "Business Twin",
                "Two beds and a shared work table; ideal for colleagues travelling together.",
                2,
                5200,
                breakfast=True,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-dhanmondi-courtyard",
        title="Dhanmondi Courtyard Residency",
        city="Dhaka",
        address="Road 27, Dhanmondi, Dhaka 1209",
        rating=4.4,
        review_count=367,
        amenities=[
            "Courtyard garden",
            "Cafe",
            "Rooftop gym",
            "Laundry",
            "Free Wi-Fi",
            "Family rooms",
        ],
        description=(
            "A quiet residential hotel a short rickshaw ride from Dhanmondi Lake and the "
            "city's best bookshops. Rooms surround a green courtyard where breakfast is "
            "served each morning."
        ),
        check_in="13:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["City", "Garden", "Long stay"],
        rooms=[
            _room(
                "dhe-courtyard-double",
                "Courtyard Double",
                "Queen bed opening onto the courtyard garden.",
                2,
                5300,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "dhe-family-room",
                "Family Room",
                "Two double beds with space for a cot, sleeping four.",
                4,
                7800,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "dhe-long-stay-studio",
                "Long-Stay Studio",
                "Open-plan studio with a kitchenette and weekly laundry.",
                2,
                6500,
                breakfast=False,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-banani-skyline",
        title="Banani Skyline Suites",
        city="Dhaka",
        address="Road 11, Banani, Dhaka 1213",
        rating=4.6,
        review_count=601,
        amenities=[
            "Rooftop pool",
            "Sky lounge",
            "Spa",
            "Airport transfer",
            "Gym",
            "Valet parking",
        ],
        description=(
            "A glassy tower above Banani's restaurant strip with a sky lounge on the "
            "14th floor and one of the neighbourhood's few rooftop pools. Suites are "
            "deliberately oversized."
        ),
        check_in="14:00",
        check_out="12:00",
        cancellation=_FREE_72H,
        tags=["Luxury", "Pool", "City"],
        rooms=[
            _room(
                "bsk-deluxe-city",
                "Deluxe City Room",
                "King bed, floor-to-ceiling windows and a rain shower.",
                2,
                7200,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "bsk-sky-suite",
                "Sky Suite",
                "One-bedroom suite with a lounge, work nook and skyline view.",
                3,
                13500,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "bsk-premier-twin",
                "Premier Twin Room",
                "Two queen beds with a separate vanity area.",
                3,
                10400,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-tea-valley-grand",
        title="Tea Valley Grand Sylhet",
        city="Sylhet",
        address="Shahjalal Upashahar Main Road, Sylhet 3100",
        rating=4.5,
        review_count=389,
        amenities=[
            "Garden",
            "Restaurant",
            "Conference hall",
            "Airport transfer",
            "Free Wi-Fi",
            "Spa",
        ],
        description=(
            "A spacious garden hotel on the road to Jaflong, built around a lawn and a "
            "kitchen that serves Sylheti and continental dishes. A comfortable base for "
            "tea-country day trips."
        ),
        check_in="14:00",
        check_out="12:00",
        cancellation=_FREE_48H,
        tags=["Garden", "Family", "Tea country"],
        rooms=[
            _room(
                "tvg-premier-king",
                "Premier King",
                "King bed facing the lawn with a writing desk and fast Wi-Fi.",
                2,
                5900,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "tvg-family-suite",
                "Family Garden Suite",
                "Two-bedroom suite with a garden-facing sitting room, sleeping four.",
                4,
                11600,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "tvg-deluxe-twin",
                "Deluxe Twin",
                "Twin beds with garden access and a walk-in shower.",
                2,
                8400,
                breakfast=True,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-ratargul-waterfront",
        title="Ratargul Waterfront Lodge",
        city="Sylhet",
        address="Ratargul Swamp Road, Gowainghat, Sylhet 3150",
        rating=4.1,
        review_count=154,
        amenities=[
            "Riverside deck",
            "Kayaks",
            "Local meals",
            "Free parking",
            "Guided boat trips",
        ],
        description=(
            "A simple riverside lodge near the Ratargul swamp forest, run by a local "
            "family. Rooms are basic but spotless, and the kitchen dishes up fresh fish "
            "with hill vegetables."
        ),
        check_in="12:00",
        check_out="11:00",
        cancellation=_NON_REFUNDABLE,
        tags=["Eco", "Riverside", "Budget"],
        rooms=[
            _room(
                "rtw-economy-double",
                "Economy Double",
                "Double bed with mosquito net and river breeze.",
                2,
                3200,
                breakfast=False,
                refundable=True,
            ),
            _room(
                "rtw-waterfront-family",
                "Waterfront Family Room",
                "Two bedrooms and a shared deck right above the channel.",
                4,
                4400,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-patenga-coastal",
        title="Patenga Coastal Inn",
        city="Chattogram",
        address="Port Road, Patenga, Chattogram 4100",
        rating=4.2,
        review_count=276,
        amenities=[
            "Sea-facing rooms",
            "Cafe",
            "Airport pickup",
            "Free parking",
            "Laundry",
        ],
        description=(
            "A straightforward coastal inn near Patenga beach and the airport, useful "
            "for early flights or a breeze-filled night in the city. Breakfast is served "
            "from 6 am."
        ),
        check_in="13:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["Airport", "Coastal", "Budget"],
        rooms=[
            _room(
                "pci-standard-breeze",
                "Standard Sea Breeze Room",
                "Queen bed, small balcony and salt air from the Bay.",
                2,
                3900,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "pci-family-quad",
                "Family Quad",
                "Four single beds arranged around a shared table.",
                4,
                5600,
                breakfast=True,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-batali-hill-heritage",
        title="Batali Hill Heritage Hotel",
        city="Chattogram",
        address="Batali Hill Road, Tigerpass, Chattogram 4000",
        rating=4.4,
        review_count=233,
        amenities=[
            "Hill-top views",
            "Heritage building",
            "Restaurant",
            "Free Wi-Fi",
            "Conference room",
        ],
        description=(
            "A restored colonial-era residence on Batali Hill with teak floors and "
            "verandas looking over the port. Small, characterful and close to the "
            "city's old quarters."
        ),
        check_in="14:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["Heritage", "Views", "City"],
        rooms=[
            _room(
                "bhc-heritage-queen",
                "Heritage Queen Room",
                "High ceiling, teak floors and a view over the port.",
                2,
                4700,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "bhc-veranda-suite",
                "Veranda Suite",
                "Corner suite with a private veranda and day bed.",
                3,
                6900,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-nilgiri-cloud-lodge",
        title="Nilgiri Cloud Lodge",
        city="Bandarban",
        address="Nilgiri Road, Thanchi, Bandarban 4610",
        rating=4.8,
        review_count=189,
        amenities=[
            "Cloud-view cottages",
            "All meals",
            "Guide service",
            "Bonfire",
            "Parking",
        ],
        description=(
            "The highest lodge on the Nilgiri ridge, wrapped in cloud most mornings. "
            "Cottages face the valley and tarps of mist rise off the hills by sunrise."
        ),
        check_in="14:00",
        check_out="11:00",
        cancellation=_FREE_72H,
        tags=["Hills", "Cloud", "Couples"],
        rooms=[
            _room(
                "ncl-valley-cottage",
                "Valley View Cottage",
                "Wood-panelled cottage with a large window facing the hills.",
                2,
                5500,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "ncl-cloud-suite",
                "Cloud Suite",
                "Two-room cottage with a private deck and breakfast table.",
                4,
                7900,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-kuakata-sunrise",
        title="Kuakata Sunrise Beach House",
        city="Kuakata",
        address="Jhauban Beach Road, Kuakata 8650",
        rating=4.3,
        review_count=167,
        amenities=[
            "Sunrise deck",
            "Beach access",
            "Restaurant",
            "Bicycle hire",
            "Free parking",
        ],
        description=(
            "A low-rise beach house on Kuakata's calm western end, built for early "
            "risers who want the sunrise over the sea from bed. Simple rooms, warm "
            "service and good local food."
        ),
        check_in="13:00",
        check_out="11:00",
        cancellation=_FREE_48H,
        tags=["Beach", "Sunrise", "Family"],
        rooms=[
            _room(
                "ksb-breeze-twin",
                "Sea Breeze Twin",
                "Two beds with a shared sunrise balcony.",
                2,
                3500,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "ksb-family-beach",
                "Family Beach Room",
                "Double bed plus two singles, sleeping four, facing the beach.",
                4,
                5100,
                breakfast=True,
                refundable=False,
            ),
        ],
    ),
    _hotel(
        hotel_id="hotel-sreemangal-canopy",
        title="Sreemangal Canopy Eco Resort",
        city="Sreemangal",
        address="Tea Garden Road, Sreemangal 3210",
        rating=4.6,
        review_count=208,
        amenities=[
            "Tea-estate views",
            "Guided tea walks",
            "Restaurant",
            "Free parking",
            "Bicycle hire",
        ],
        description=(
            "A light-filled eco resort among the tea gardens, with timber walkways "
            "raised above the bushes and a dining room that uses produce from nearby "
            "farms. Birdsong is guaranteed."
        ),
        check_in="14:00",
        check_out="11:00",
        cancellation=_FREE_72H,
        tags=["Tea country", "Eco", "Couples"],
        rooms=[
            _room(
                "sic-canopy-room",
                "Canopy Room",
                "Timber-framed room with a balcony over the tea bushes.",
                2,
                4600,
                breakfast=True,
                refundable=True,
            ),
            _room(
                "sic-tea-suite",
                "Tea Garden Suite",
                "Duplex suite with a private deck and a view of the misty hills.",
                3,
                6800,
                breakfast=True,
                refundable=True,
            ),
        ],
    ),
]


# ---------------------------------------------------------------------------
# Tours, holiday packages and Umrah
# ---------------------------------------------------------------------------


def _tour(
    *,
    tour_id: str,
    category: str,
    title: str,
    city: str,
    country: str,
    nights: int,
    rating: float,
    review_count: int,
    price: int,
    tags: list[str],
    description: str,
    itinerary: list[tuple[str, str]],
    inclusions: list[str],
    exclusions: list[str],
    departures: list[dict[str, Any]],
) -> dict[str, Any]:
    if category not in {"holiday", "umrah"}:
        raise ValueError(f"unsupported tour category: {category}")
    days = nights + 1
    if len(itinerary) != days:
        raise ValueError(f"{tour_id}: itinerary has {len(itinerary)} days, expected {days}")
    if not departures or min(item["price"] for item in departures) != price:
        raise ValueError(f"{tour_id}: price must equal the lowest departure price")
    return {
        "id": tour_id,
        "kind": "tour",
        "category": category,
        "title": title,
        "city": city,
        "country": country,
        "nights": nights,
        "days": days,
        "rating": rating,
        "reviewCount": review_count,
        "price": price,
        "tags": list(tags),
        "description": description,
        "itinerary": list(itinerary),
        "inclusions": list(inclusions),
        "exclusions": list(exclusions),
        "departures": [dict(item) for item in departures],
    }


TOURS: list[dict[str, Any]] = [
    _tour(
        tour_id="tour-nepal-kathmandu-pokhara",
        category="holiday",
        title="Nepal: Kathmandu & Pokhara Valley",
        city="Kathmandu & Pokhara",
        country="Nepal",
        nights=5,
        rating=4.7,
        review_count=214,
        price=78500,
        tags=["Mountain", "Culture", "Family"],
        description=(
            "Six unhurried days linking Kathmandu's temple squares with Pokhara's lake "
            "and mountain views. Private transport, a local guide and hand-picked "
            "boutique hotels keep the pace comfortable."
        ),
        itinerary=[
            (
                "Arrive in Kathmandu",
                "Meet your guide at Tribhuvan International Airport and transfer to a "
                "Thamel hotel. The evening is free to wander the old lanes around Durbar Square.",
            ),
            (
                "Kathmandu heritage circuit",
                "Visit Swayambhunath, Boudhanath and Pashupatinath with a local guide, "
                "then return to Thamel for dinner.",
            ),
            (
                "Scenic drive to Pokhara",
                "Travel the Prithvi Highway along the Trishuli river with breaks, then "
                "check in beside Phewa Lake.",
            ),
            (
                "Pokhara lakes and caves",
                "Boat across Phewa Lake, explore Barahi Temple, Davis Falls and "
                "Gupteshwor Cave, then walk the Lakeside promenade.",
            ),
            (
                "Sunrise at Sarangkot",
                "Early transfer to Sarangkot for sunrise over the Annapurna range, "
                "followed by a relaxed afternoon at the lake.",
            ),
            (
                "Return to Kathmandu",
                "Fly or drive back to Kathmandu depending on the season, with an "
                "evening transfer to the airport for onward flights.",
            ),
        ],
        inclusions=[
            "5 nights in hand-picked hotels",
            "Daily breakfast",
            "Airport transfers and private air-conditioned vehicle",
            "English-speaking local guide",
            "Sightseeing entry fees listed in the itinerary",
        ],
        exclusions=[
            "International airfare",
            "Nepal visa fee",
            "Lunches and dinners not mentioned",
            "Travel insurance",
            "Personal expenses and tips",
        ],
        departures=[
            {"date": "2027-01-16", "price": 78500, "seatsLeft": 8},
            {"date": "2027-02-06", "price": 79900, "seatsLeft": 6},
            {"date": "2027-03-06", "price": 81200, "seatsLeft": 10},
        ],
    ),
    _tour(
        tour_id="tour-bhutan-paro-thimphu",
        category="holiday",
        title="Bhutan: Paro, Thimphu & Punakha",
        city="Paro, Thimphu & Punakha",
        country="Bhutan",
        nights=4,
        rating=4.8,
        review_count=132,
        price=124000,
        tags=["Culture", "Mountain", "Slow travel"],
        description=(
            "A gentle introduction to the kingdom's dzongs, valleys and cliffside "
            "monasteries. The Sustainable Development Fee, full board and a licensed "
            "Bhutanese guide are included."
        ),
        itinerary=[
            (
                "Arrive in Paro",
                "Fly into Paro, meet your Bhutanese guide and drive along the river "
                "valley to Thimphu. Evening at the weekend market.",
            ),
            (
                "Thimphu sites",
                "Explore Buddha Dordenma, the National Memorial Chorten and the Folk "
                "Heritage Museum, then drive to Punakha in the afternoon.",
            ),
            (
                "Punakha valley",
                "Walk through rice fields to Punakha Dzong, visit Chimi Lhakhang and "
                "return to Thimphu by evening.",
            ),
            (
                "Back to Paro",
                "Drive to Paro, hike to the cliffside Taktsang monastery if conditions "
                "allow, and explore Paro town.",
            ),
            (
                "Departure",
                "Transfer to Paro airport after breakfast, with the morning free for "
                "last-minute shopping.",
            ),
        ],
        inclusions=[
            "Sustainable Development Fee",
            "4 nights in comfortable three-star hotels",
            "All meals as per the itinerary",
            "Licensed Bhutanese guide and private vehicle",
            "Entry permits and sightseeing fees",
        ],
        exclusions=[
            "International flights",
            "Travel insurance",
            "Beverages and personal shopping",
            "Tips for guide and driver",
        ],
        departures=[
            {"date": "2027-03-12", "price": 124000, "seatsLeft": 6},
            {"date": "2027-04-09", "price": 129500, "seatsLeft": 4},
            {"date": "2027-05-14", "price": 131000, "seatsLeft": 8},
        ],
    ),
    _tour(
        tour_id="tour-maldives-maafushi",
        category="holiday",
        title="Maldives: Maafushi Island Escape",
        city="Maafushi",
        country="Maldives",
        nights=3,
        rating=4.6,
        review_count=265,
        price=96000,
        tags=["Beach", "Honeymoon", "Island"],
        description=(
            "Guesthouse comfort on a local island with a reef at the doorstep. "
            "Round-trip speedboat, a guided snorkeling trip and a private sandbank "
            "picnic are all part of the package."
        ),
        itinerary=[
            (
                "Arrive in Male and speedboat to Maafushi",
                "Land at Velana International Airport, meet the speedboat desk and "
                "cross to Maafushi in about 30 minutes. Sunset on the beach.",
            ),
            (
                "Snorkeling and reef day",
                "Boat trip to a nearby reef for snorkeling with a local guide; the "
                "afternoon is free on the coral sand beach.",
            ),
            (
                "Sandbank and water sports",
                "Visit a private sandbank for swimming and photos, with optional "
                "kayaking or jet ski in the afternoon.",
            ),
            (
                "Return to Male",
                "Breakfast, a short walk through Maafushi's craft lanes, then the "
                "speedboat back to the airport for departure.",
            ),
        ],
        inclusions=[
            "3 nights in an air-conditioned guesthouse",
            "Daily breakfast and dinner",
            "Round-trip speedboat transfers",
            "Guided snorkeling trip and sandbank excursion",
            "Resident local guide",
        ],
        exclusions=[
            "International airfare",
            "Lunch",
            "Resort day passes and water sports",
            "Travel insurance and tips",
        ],
        departures=[
            {"date": "2027-01-22", "price": 96000, "seatsLeft": 6},
            {"date": "2027-02-19", "price": 98500, "seatsLeft": 8},
            {"date": "2027-03-19", "price": 99900, "seatsLeft": 4},
        ],
    ),
    _tour(
        tour_id="tour-thailand-bangkok-pattaya",
        category="holiday",
        title="Thailand: Bangkok & Pattaya Highlights",
        city="Bangkok & Pattaya",
        country="Thailand",
        nights=4,
        rating=4.5,
        review_count=488,
        price=62500,
        tags=["City", "Beach", "Family"],
        description=(
            "Bangkok's temples and canals paired with a couple of relaxed days on "
            "Pattaya's beach. A good first trip to Thailand with enough free time for "
            "shopping and food streets."
        ),
        itinerary=[
            (
                "Arrive in Bangkok",
                "Airport pickup and hotel check-in. Evening free on Sukhumvit or a Chao "
                "Phraya river walk.",
            ),
            (
                "Bangkok temple and city tour",
                "Guided visit to Wat Trimit and Wat Pho, a longtail boat ride on the "
                "canals, and the afternoon in Chinatown.",
            ),
            (
                "Bangkok to Pattaya",
                "Drive to Pattaya with a stop at the floating market; evening at the "
                "beach promenade.",
            ),
            (
                "Coral Island by speedboat",
                "Full-day speedboat trip to Coral Island with time to swim and relax on "
                "the beach; lunch is included.",
            ),
            (
                "Departure",
                "Free morning for last-minute shopping, then transfer to Suvarnabhumi Airport.",
            ),
        ],
        inclusions=[
            "4 nights in centrally located hotels",
            "Daily breakfast",
            "Round-trip airport transfers",
            "Pattaya speedboat tour with lunch",
            "Guided city tours",
        ],
        exclusions=[
            "International airfare",
            "Thailand visa fees",
            "Lunches and dinners not listed",
            "Optional shows and tipping",
        ],
        departures=[
            {"date": "2027-01-09", "price": 62500, "seatsLeft": 12},
            {"date": "2027-02-13", "price": 64000, "seatsLeft": 10},
            {"date": "2027-03-20", "price": 65200, "seatsLeft": 14},
        ],
    ),
    _tour(
        tour_id="tour-malaysia-kuala-lumpur",
        category="holiday",
        title="Malaysia: Kuala Lumpur & Genting Highlands",
        city="Kuala Lumpur & Genting",
        country="Malaysia",
        nights=3,
        rating=4.5,
        review_count=312,
        price=69000,
        tags=["City", "Family", "Shopping"],
        description=(
            "A compact city break built around Kuala Lumpur's landmarks and a day trip "
            "up to Genting Highlands. Shopping malls, hawker food and the cable car are "
            "all within easy reach."
        ),
        itinerary=[
            (
                "Arrive in Kuala Lumpur",
                "Meet at KLIA and transfer to the city hotel. Evening at the Twin "
                "Towers fountain plaza.",
            ),
            (
                "Kuala Lumpur city tour",
                "Visit the National Mosque, Merdeka Square, Central Market and the KL "
                "Tower viewpoint; afternoon free in Bukit Bintang.",
            ),
            (
                "Genting Highlands day trip",
                "Shared transfer to Genting with return cable-car tickets and a free "
                "afternoon at the resort.",
            ),
            (
                "Departure",
                "Breakfast and transfer to Kuala Lumpur International Airport.",
            ),
        ],
        inclusions=[
            "3 nights in a four-star city hotel",
            "Daily breakfast",
            "Airport transfers",
            "Guided Kuala Lumpur city tour",
            "Genting Highlands return cable car",
        ],
        exclusions=[
            "International airfare",
            "Malaysia visa fee",
            "Meals not mentioned",
            "Optional theme-park rides and insurance",
        ],
        departures=[
            {"date": "2027-01-23", "price": 69000, "seatsLeft": 8},
            {"date": "2027-02-27", "price": 70500, "seatsLeft": 6},
            {"date": "2027-03-13", "price": 71900, "seatsLeft": 10},
        ],
    ),
    _tour(
        tour_id="tour-saint-martin-coral",
        category="holiday",
        title="Saint Martin: Coral Island Getaway",
        city="Saint Martin",
        country="Bangladesh",
        nights=2,
        rating=4.4,
        review_count=176,
        price=24500,
        tags=["Beach", "Island", "Weekend"],
        description=(
            "A short escape to the country's only coral island, with ship tickets from "
            "Teknaf, a cottage by the beach and a local boat trip to Chera Dwip "
            "included."
        ),
        itinerary=[
            (
                "Depart Teknaf for Saint Martin",
                "Board the morning ship from Teknaf for the crossing to the island. "
                "Check in at the cottage and spend the afternoon at the beach.",
            ),
            (
                "Island and coral reef tour",
                "Local boat tour to Chera Dwip and the coral reef area, with free time "
                "to swim and sample fresh seafood.",
            ),
            (
                "Return to Teknaf",
                "Sunrise walk, breakfast and the return ship to Teknaf by midday.",
            ),
        ],
        inclusions=[
            "2 nights in a beach cottage",
            "2 breakfasts and 2 dinners",
            "Return ship tickets from Teknaf",
            "Island boat tour with local guide",
        ],
        exclusions=[
            "Transport to Teknaf",
            "Lunch",
            "Personal expenses, insurance and tips",
        ],
        departures=[
            {"date": "2027-01-14", "price": 24500, "seatsLeft": 20},
            {"date": "2027-02-11", "price": 25200, "seatsLeft": 18},
            {"date": "2027-03-11", "price": 26000, "seatsLeft": 16},
        ],
    ),
    _tour(
        tour_id="tour-sri-lanka-colombo-kandy",
        category="holiday",
        title="Sri Lanka: Colombo, Kandy & Ella",
        city="Colombo, Kandy & Ella",
        country="Sri Lanka",
        nights=5,
        rating=4.6,
        review_count=197,
        price=89000,
        tags=["Culture", "Hill country", "Tea"],
        description=(
            "Temples, tea estates and the famous Kandy-to-Ella train in one loop. "
            "Reserved train seats and a private driver-guide make the hill country "
            "effortless."
        ),
        itinerary=[
            (
                "Arrive in Colombo",
                "Airport meet-and-greet and transfer to the hotel; evening walk along "
                "Galle Face Green.",
            ),
            (
                "Colombo to Kandy",
                "Drive through rubber gardens to Kandy, visit the Temple of the Tooth "
                "and enjoy a Kandyan dance show.",
            ),
            (
                "Kandy to Ella by train",
                "Board the scenic hill-country train to Ella, with views of tea estates "
                "and the Nine Arch Bridge.",
            ),
            (
                "Ella sights",
                "Explore Little Adam's Peak and Ravana Falls, then spend the evening in Ella town.",
            ),
            (
                "Ella to Colombo",
                "Drive west through the hills with a stop for tea tasting, arriving in "
                "Colombo for the night.",
            ),
            (
                "Departure",
                "Free morning for shopping, then transfer to Bandaranaike International Airport.",
            ),
        ],
        inclusions=[
            "5 nights in boutique hotels",
            "Daily breakfast",
            "Airport transfers and private vehicle with driver-guide",
            "Reserved Kandy to Ella train tickets",
            "Temple and site entry fees",
        ],
        exclusions=[
            "International airfare",
            "ETA fee",
            "Lunches and dinners",
            "Travel insurance and tipping",
        ],
        departures=[
            {"date": "2027-01-30", "price": 89000, "seatsLeft": 8},
            {"date": "2027-02-20", "price": 91500, "seatsLeft": 6},
            {"date": "2027-03-27", "price": 93000, "seatsLeft": 10},
        ],
    ),
    _tour(
        tour_id="tour-turkey-istanbul-cappadocia",
        category="holiday",
        title="Turkey: Istanbul & Cappadocia Trail",
        city="Istanbul & Cappadocia",
        country="Turkey",
        nights=6,
        rating=4.7,
        review_count=143,
        price=158000,
        tags=["Culture", "History", "Hot air balloon"],
        description=(
            "A week split between Istanbul's imperial landmarks and Cappadocia's rock "
            "valleys. Domestic flights, museum tickets and a local guide in both cities "
            "are included."
        ),
        itinerary=[
            (
                "Arrive in Istanbul",
                "Meet at Istanbul Airport and transfer to the Sultanahmet hotel. "
                "Evening at the Hippodrome.",
            ),
            (
                "Old Istanbul",
                "Guided tour of Hagia Sophia, the Blue Mosque, Topkapi Palace and the "
                "Grand Bazaar.",
            ),
            (
                "Bosphorus cruise",
                "Morning cruise between Asia and Europe, then free time in Ortakoy and "
                "an evening domestic flight to Kayseri.",
            ),
            (
                "Cappadocia valleys",
                "Transfer to Goreme, explore Devrent and Pasabag valleys and visit a "
                "pottery workshop in Avanos.",
            ),
            (
                "Underground city and caves",
                "Visit Derinkuyu underground city and Uchisar Castle; optional hot-air "
                "balloon flight at dawn.",
            ),
            (
                "Return to Istanbul",
                "Morning free in Goreme, afternoon flight back to Istanbul and transfer "
                "to the hotel.",
            ),
            (
                "Departure",
                "Breakfast and private transfer to Istanbul Airport.",
            ),
        ],
        inclusions=[
            "6 nights in boutique hotels",
            "Daily breakfast",
            "Airport transfers and domestic flights",
            "Guided city tours in Istanbul and Cappadocia",
            "Museum entry tickets listed in the itinerary",
        ],
        exclusions=[
            "International airfare",
            "Turkey visa fee",
            "Lunches, dinners and balloon ride",
            "Travel insurance and tips",
        ],
        departures=[
            {"date": "2027-02-14", "price": 158000, "seatsLeft": 6},
            {"date": "2027-03-21", "price": 162000, "seatsLeft": 8},
            {"date": "2027-04-18", "price": 165500, "seatsLeft": 4},
        ],
    ),
    _tour(
        tour_id="tour-sajek-valley-cloud",
        category="holiday",
        title="Sajek Valley: Cloud Trail Weekend",
        city="Sajek Valley",
        country="Bangladesh",
        nights=2,
        rating=4.3,
        review_count=261,
        price=12500,
        tags=["Hill", "Weekend", "Group"],
        description=(
            "A budget-friendly weekend above the clouds, with overnight coach from "
            "Dhaka, jeep transfers along the ridge and a cottage facing the valley. "
            "All meals are included."
        ),
        itinerary=[
            (
                "Overnight bus to Khagrachhari",
                "Board the overnight coach from Dhaka in the evening; your guide meets "
                "you at Khagrachhari at dawn.",
            ),
            (
                "Jeep to Sajek and sunset point",
                "Travel by shared jeep along the ridge road to Sajek, check in at the "
                "cottage and walk to a sunset viewpoint.",
            ),
            (
                "Sunrise, spring pool and return",
                "Watch the sea of clouds from the ridge, visit the spring pool, then "
                "jeep and coach back to Dhaka.",
            ),
        ],
        inclusions=[
            "2 nights in a valley-view cottage",
            "All meals as per the itinerary",
            "Dhaka to Khagrachhari return coach",
            "Shared jeep transfers and local guide",
        ],
        exclusions=[
            "Personal expenses and drinks",
            "Travel insurance and tips",
        ],
        departures=[
            {"date": "2027-01-08", "price": 12500, "seatsLeft": 24},
            {"date": "2027-02-05", "price": 13200, "seatsLeft": 20},
            {"date": "2027-03-05", "price": 13800, "seatsLeft": 18},
        ],
    ),
    _tour(
        tour_id="tour-sundarbans-mangrove",
        category="holiday",
        title="Sundarbans: Mangrove River Expedition",
        city="Sundarbans",
        country="Bangladesh",
        nights=3,
        rating=4.5,
        review_count=149,
        price=28000,
        tags=["Nature", "Wildlife", "Boat"],
        description=(
            "Three nights on a comfortable river vessel threading the mangrove "
            "channels of the Sundarbans. Forest permits and an armed guard are arranged "
            "so you can focus on birdlife and quiet lookout points."
        ),
        itinerary=[
            (
                "Board at Mongla",
                "Arrive in Mongla by noon and board your vessel; afternoon sail through "
                "the river channels towards the forest.",
            ),
            (
                "Into the mangrove",
                "Walk a forest trail with a guide and armed forest guard, then sail to "
                "a watchtower for wildlife spotting.",
            ),
            (
                "Deep forest channels",
                "Full day of slow cruising through the Sundarbans, with birdwatching "
                "and stops at fishing villages.",
            ),
            (
                "Return to Mongla",
                "Morning river sail back to Mongla and transfer to Khulna for onward "
                "buses or flights.",
            ),
        ],
        inclusions=[
            "3 nights on the vessel in twin cabins",
            "All meals on board",
            "Forest permits and armed forest guard",
            "Boat transfers and local guide",
        ],
        exclusions=[
            "Transport to Mongla",
            "Drinks, personal expenses and tips",
            "Travel insurance",
        ],
        departures=[
            {"date": "2027-01-21", "price": 28000, "seatsLeft": 16},
            {"date": "2027-02-18", "price": 29500, "seatsLeft": 14},
            {"date": "2027-03-25", "price": 30500, "seatsLeft": 12},
        ],
    ),
    _tour(
        tour_id="umrah-economy-9n",
        category="umrah",
        title="Umrah Economy: Makkah & Madinah",
        city="Makkah & Madinah",
        country="Saudi Arabia",
        nights=9,
        rating=4.7,
        review_count=302,
        price=128000,
        tags=["Umrah", "Economy", "Group"],
        description=(
            "A well-organised ten-day Umrah with hotels within easy reach of both "
            "Haramayn, weekday departures and a guide who stays with the group "
            "throughout."
        ),
        itinerary=[
            (
                "Depart Dhaka for Jeddah",
                "Fly from Dhaka to Jeddah, clear immigration and transfer by coach to "
                "Makkah. Check in and rest.",
            ),
            (
                "First Umrah",
                "Join the guided group for Umrah rituals at Masjid al-Haram, with a "
                "briefing on tawaf and sa'i.",
            ),
            (
                "Makkah at your pace",
                "Free day for prayers and reflection; the guide offers an optional "
                "evening walking tour of the old city.",
            ),
            (
                "Makkah ziyarah",
                "Visit the historical sites around Makkah, including Jabal al-Noor, "
                "Mina, Muzdalifah and Arafat.",
            ),
            (
                "Extra Umrah and free time",
                "Optional second Umrah arranged by the group, followed by free time "
                "near the Haram.",
            ),
            (
                "Transfer to Madinah",
                "Travel to Madinah by air-conditioned coach, check in and visit Masjid "
                "an-Nabawi for evening prayers.",
            ),
            (
                "Rawdah and Haram visits",
                "Guided group visits to the Rawdah, subject to permit, and prayers at "
                "Masjid an-Nabawi.",
            ),
            (
                "Madinah ziyarah",
                "Visit Quba Mosque, Uhud Mountain and the date market with a knowledgeable guide.",
            ),
            (
                "Free day in Madinah",
                "A day for personal worship and shopping, with the guide available for assistance.",
            ),
            (
                "Return to Dhaka",
                "Transfer to Jeddah airport after breakfast for the return flight to Dhaka.",
            ),
        ],
        inclusions=[
            "Return airfare Dhaka to Jeddah",
            "5 nights in Makkah and 4 nights in Madinah",
            "Breakfast and dinner daily",
            "Airport and intercity transfers",
            "Umrah visa processing, group guide and ziyarah tours",
        ],
        exclusions=[
            "Lunch",
            "Personal expenses and laundry",
            "Travel insurance and tips",
            "Extra Umrah transport",
        ],
        departures=[
            {"date": "2027-01-15", "price": 128000, "seatsLeft": 14},
            {"date": "2027-02-12", "price": 131000, "seatsLeft": 10},
            {"date": "2027-03-12", "price": 136000, "seatsLeft": 12},
        ],
    ),
    _tour(
        tour_id="umrah-premium-6n",
        category="umrah",
        title="Umrah Premium: Haram-View Stay",
        city="Makkah & Madinah",
        country="Saudi Arabia",
        nights=6,
        rating=4.9,
        review_count=168,
        price=185000,
        tags=["Umrah", "Premium", "Haram view"],
        description=(
            "A shorter, more comfortable Umrah with a Haram-view hotel in Makkah, "
            "buffet meals and private transfers. Limited seats keep the group small."
        ),
        itinerary=[
            (
                "Fly Dhaka to Jeddah",
                "Depart Dhaka on the evening flight and transfer to a Haram-view hotel in Makkah.",
            ),
            (
                "Umrah with guide",
                "Perform Umrah with your guide and attend a short orientation at the hotel.",
            ),
            (
                "Makkah ziyarah",
                "Private ziyarah tour covering Jabal al-Noor, Mina, Muzdalifah and Arafat.",
            ),
            (
                "Free day in Makkah",
                "Spend the day in prayer at Masjid al-Haram; optionally book a second Umrah.",
            ),
            (
                "Transfer to Madinah",
                "Morning coach to Madinah, check in near Masjid an-Nabawi and join "
                "evening prayers.",
            ),
            (
                "Madinah ziyarah",
                "Visit Quba, Uhud and the date market, with time for Rawdah visits "
                "subject to permit.",
            ),
            (
                "Depart from Madinah",
                "Transfer to Madinah airport for the return flight to Dhaka.",
            ),
        ],
        inclusions=[
            "Return airfare",
            "4 nights in a Haram-view Makkah hotel",
            "2 nights in a Madinah hotel near the Haram",
            "Buffet breakfast and dinner",
            "VIP transfers, visa processing, guide and ziyarah",
        ],
        exclusions=[
            "Lunch",
            "Travel insurance and shopping",
            "Tips for guides and drivers",
        ],
        departures=[
            {"date": "2027-01-22", "price": 185000, "seatsLeft": 8},
            {"date": "2027-02-19", "price": 189000, "seatsLeft": 6},
            {"date": "2027-03-19", "price": 194000, "seatsLeft": 8},
        ],
    ),
    _tour(
        tour_id="umrah-ramadan-10n",
        category="umrah",
        title="Ramadan Umrah: Last Ten Nights",
        city="Makkah & Madinah",
        country="Saudi Arabia",
        nights=10,
        rating=4.8,
        review_count=121,
        price=215000,
        tags=["Umrah", "Ramadan", "Spiritual"],
        description=(
            "Eleven days in the Haramayn during the blessed final ten nights of "
            "Ramadan, with suhoor and iftar arranged and a scholar-guide accompanying "
            "the group."
        ),
        itinerary=[
            (
                "Depart Dhaka for Jeddah",
                "Fly to Jeddah and transfer to Makkah for the first nights of Ramadan.",
            ),
            (
                "First Umrah",
                "Guided Umrah and a briefing on the virtues of the last ten nights.",
            ),
            (
                "Makkah worship",
                "Free day at the Haram with group iftar arrangements.",
            ),
            (
                "Ziyarah in Makkah",
                "Visit the historic sites around Makkah between prayers.",
            ),
            (
                "Night prayers",
                "Rest during the day and join the group for qiyam at Masjid al-Haram.",
            ),
            (
                "Second Umrah",
                "Optional second Umrah with the group, followed by rest.",
            ),
            (
                "Transfer to Madinah",
                "Travel to Madinah and check in near Masjid an-Nabawi.",
            ),
            (
                "Madinah worship",
                "A day of prayer and reflection at the Prophet's Mosque.",
            ),
            (
                "Madinah ziyarah",
                "Visit Quba, Uhud and the date market with a scholar-guide.",
            ),
            (
                "Final day in Madinah",
                "Free day for worship and shopping; group iftar at the hotel.",
            ),
            (
                "Return to Dhaka",
                "Transfer to Jeddah or Madinah airport for the return flight.",
            ),
        ],
        inclusions=[
            "Return airfare",
            "6 nights in Makkah and 4 nights in Madinah",
            "Suhoor and iftar daily",
            "All transfers and Umrah visa",
            "Scholar-led group and ziyarah tours",
        ],
        exclusions=[
            "Personal expenses and shopping",
            "Travel insurance and tips",
            "Extra Umrah transport",
        ],
        departures=[
            {"date": "2027-02-25", "price": 215000, "seatsLeft": 12},
            {"date": "2027-03-01", "price": 219000, "seatsLeft": 8},
            {"date": "2027-03-05", "price": 224000, "seatsLeft": 6},
        ],
    ),
    _tour(
        tour_id="umrah-family-7n",
        category="umrah",
        title="Umrah Family: Together in the Haramayn",
        city="Makkah & Madinah",
        country="Saudi Arabia",
        nights=7,
        rating=4.8,
        review_count=205,
        price=149000,
        tags=["Umrah", "Family", "Kids"],
        description=(
            "An eight-day family Umrah paced for children and grandparents, with "
            "family rooms, a patient guide and transfers timed around prayer rather "
            "than the other way round."
        ),
        itinerary=[
            (
                "Depart Dhaka",
                "Fly to Jeddah with the family group and transfer to Makkah.",
            ),
            (
                "Family Umrah",
                "Perform Umrah together with a guide who paces the rituals for children "
                "and elders.",
            ),
            (
                "Makkah ziyarah",
                "Half-day ziyarah tour to Jabal al-Noor, Mina and Arafat.",
            ),
            (
                "Free day in Makkah",
                "Prayers at the Haram and a family-friendly visit to a nearby mall.",
            ),
            (
                "Transfer to Madinah",
                "Coach to Madinah, check in to family rooms and visit Masjid an-Nabawi.",
            ),
            (
                "Madinah ziyarah",
                "Visit Quba Mosque, Uhud and the date market; free evening.",
            ),
            (
                "Madinah free day",
                "A relaxed day for worship, shopping and children's activities near the hotel.",
            ),
            (
                "Return to Dhaka",
                "Transfer to the airport for the return flight.",
            ),
        ],
        inclusions=[
            "Return airfare",
            "4 nights in Makkah family rooms and 3 nights in Madinah",
            "Breakfast and dinner daily",
            "Family transfers, visa processing and guide",
            "Ziyarah tours in both cities",
        ],
        exclusions=[
            "Lunch",
            "Travel insurance, child extras and tips",
            "Personal expenses",
        ],
        departures=[
            {"date": "2027-01-29", "price": 149000, "seatsLeft": 16},
            {"date": "2027-02-26", "price": 153000, "seatsLeft": 12},
            {"date": "2027-03-26", "price": 157000, "seatsLeft": 14},
        ],
    ),
]


# ---------------------------------------------------------------------------
# Visa products
# ---------------------------------------------------------------------------


def _visa_steps(country: str) -> list[str]:
    return [
        f"Choose the {country} visa service and review the document checklist.",
        "Complete the online application with your passport and travel details.",
        "Upload clear colour scans of every required document.",
        "Pay the government fee and Uddol service charge by card or mobile banking.",
        "Receive the approved visa or e-visa by email and carry a printed copy when travelling.",
    ]


def _visa(
    *,
    visa_id: str,
    title: str,
    country: str,
    country_code: str,
    visa_type: str,
    entry_type: str,
    stay_days: int,
    validity_days: int,
    processing_days: int,
    government_fee: int,
    service_fee: int,
    requirements: list[str],
    documents: list[str],
    tags: list[str],
) -> dict[str, Any]:
    return {
        "id": visa_id,
        "kind": "visa",
        "title": title,
        "country": country,
        "countryCode": country_code,
        "visaType": visa_type,
        "entryType": entry_type,
        "stayDays": stay_days,
        "validityDays": validity_days,
        "processingDays": processing_days,
        "price": int(government_fee) + int(service_fee),
        "fees": {"service": int(service_fee), "government": int(government_fee)},
        "requirements": list(requirements),
        "steps": _visa_steps(country),
        "documents": list(documents),
        "tags": list(tags),
    }


VISAS: list[dict[str, Any]] = [
    _visa(
        visa_id="visa-thailand-tourist",
        title="Thailand Tourist e-Visa",
        country="Thailand",
        country_code="TH",
        visa_type="Tourist Visa",
        entry_type="Single Entry",
        stay_days=60,
        validity_days=90,
        processing_days=12,
        government_fee=5325,
        service_fee=675,
        requirements=[
            "Passport valid for at least 6 months from the date of travel",
            "Confirmed return ticket and accommodation booking",
            "Bank statement showing at least BDT 80,000 per traveller for the last 6 months",
            "Ordinary passport holders must obtain an e-visa before travel",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph on a white background",
            "Six-month bank statement",
            "Confirmed flight and hotel bookings",
        ],
        tags=["Tourist", "e-Visa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-malaysia-tourist",
        title="Malaysia Tourist eVisa",
        country="Malaysia",
        country_code="MY",
        visa_type="Tourist Visa",
        entry_type="Single Entry",
        stay_days=30,
        validity_days=90,
        processing_days=5,
        government_fee=4600,
        service_fee=600,
        requirements=[
            "Passport valid for at least 6 months",
            "Return flight booking and proof of accommodation",
            "Sufficient funds for the intended stay (suggested BDT 60,000)",
            "Travel itinerary covering the full duration of the trip",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent passport-size colour photograph",
            "Return flight ticket",
            "Hotel booking confirmation",
        ],
        tags=["Tourist", "eVisa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-singapore-tourist",
        title="Singapore Tourist e-Visa",
        country="Singapore",
        country_code="SG",
        visa_type="Tourist Visa",
        entry_type="Single Entry",
        stay_days=30,
        validity_days=63,
        processing_days=7,
        government_fee=5800,
        service_fee=700,
        requirements=[
            "Passport valid for at least 6 months",
            "Completed application form with contact details in Bangladesh",
            "Proof of accommodation and return ticket",
            "Bank statement for the last 3 months",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph on a white background",
            "Bank statement for the last 3 months",
            "Return flight and hotel bookings",
        ],
        tags=["Tourist", "e-Visa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-uae-tourist",
        title="UAE Tourist Visa (30 Days)",
        country="United Arab Emirates",
        country_code="AE",
        visa_type="Tourist Visa",
        entry_type="Single Entry",
        stay_days=30,
        validity_days=60,
        processing_days=5,
        government_fee=9000,
        service_fee=800,
        requirements=[
            "Passport valid for at least 6 months",
            "Confirmed return flight",
            "Hotel booking or host details",
            "Travel insurance recommended for the duration of stay",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph",
            "Return flight ticket",
            "Hotel booking confirmation",
        ],
        tags=["Tourist", "e-Visa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-turkey-tourist",
        title="Turkey Tourist e-Visa",
        country="Turkey",
        country_code="TR",
        visa_type="Tourist Visa",
        entry_type="Single Entry",
        stay_days=30,
        validity_days=180,
        processing_days=10,
        government_fee=11500,
        service_fee=1000,
        requirements=[
            "Passport valid for at least 6 months",
            "Return ticket and hotel reservation",
            "Supporting bank statement for the last 3 months",
            "Travel insurance covering the duration of the trip",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent biometric-style photograph",
            "Bank statement for the last 3 months",
            "Flight and hotel reservations",
        ],
        tags=["Tourist", "e-Visa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-saudi-umrah-tourist",
        title="Saudi Arabia Umrah & Tourist eVisa",
        country="Saudi Arabia",
        country_code="SA",
        visa_type="Umrah & Tourist Visa",
        entry_type="Single Entry",
        stay_days=90,
        validity_days=365,
        processing_days=7,
        government_fee=17000,
        service_fee=1500,
        requirements=[
            "Passport valid for at least 6 months",
            "Return flight and confirmed accommodation",
            "Vaccination record as required by the current Saudi health advisory",
            "Mahram documentation where applicable for travellers below the age guidance",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph on a white background",
            "Return flight ticket",
            "Hotel booking confirmation",
            "Vaccination certificate",
        ],
        tags=["Umrah", "Tourist", "eVisa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-india-tourist",
        title="India Tourist e-Visa",
        country="India",
        country_code="IN",
        visa_type="Tourist Visa",
        entry_type="Double Entry",
        stay_days=30,
        validity_days=120,
        processing_days=8,
        government_fee=4200,
        service_fee=600,
        requirements=[
            "Passport valid for at least 6 months",
            "Recent photograph with a plain white background",
            "Return ticket and proof of accommodation",
            "Approved e-visa must be carried when boarding",
        ],
        documents=[
            "Passport bio-data page scan",
            "Digital colour photograph",
            "Return flight ticket",
            "Hotel booking confirmation",
        ],
        tags=["Tourist", "e-Visa", "Double Entry"],
    ),
    _visa(
        visa_id="visa-sri-lanka-eta",
        title="Sri Lanka Tourist ETA",
        country="Sri Lanka",
        country_code="LK",
        visa_type="Tourist Visa",
        entry_type="Double Entry",
        stay_days=30,
        validity_days=180,
        processing_days=4,
        government_fee=4000,
        service_fee=500,
        requirements=[
            "Passport valid for at least 6 months",
            "Confirmed return ticket",
            "Proof of sufficient funds or hotel booking",
            "ETA approval must be held before boarding",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph",
            "Return flight ticket",
            "Accommodation booking",
        ],
        tags=["Tourist", "ETA", "Double Entry"],
    ),
    _visa(
        visa_id="visa-thailand-business",
        title="Thailand Business Non-Immigrant Visa",
        country="Thailand",
        country_code="TH",
        visa_type="Business Visa",
        entry_type="Single Entry",
        stay_days=90,
        validity_days=180,
        processing_days=15,
        government_fee=11000,
        service_fee=1000,
        requirements=[
            "Passport valid for at least 6 months",
            "Invitation letter from the Thai partner or employer",
            "Company documents from the Bangladeshi employer",
            "Bank statement for the last 6 months",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph",
            "Invitation letter from the Thai company",
            "Employer cover letter and trade documents",
            "Six-month bank statement",
        ],
        tags=["Business", "e-Visa", "Single Entry"],
    ),
    _visa(
        visa_id="visa-malaysia-business",
        title="Malaysia Business eVisa",
        country="Malaysia",
        country_code="MY",
        visa_type="Business Visa",
        entry_type="Single Entry",
        stay_days=30,
        validity_days=90,
        processing_days=7,
        government_fee=7700,
        service_fee=800,
        requirements=[
            "Passport valid for at least 6 months",
            "Invitation from the Malaysian host company",
            "Applicant employer's cover letter",
            "Return ticket and hotel booking",
        ],
        documents=[
            "Passport bio-data page scan",
            "Recent colour photograph",
            "Invitation letter from the Malaysian host",
            "Employer cover letter",
        ],
        tags=["Business", "eVisa", "Single Entry"],
    ),
]


# ---------------------------------------------------------------------------
# Query helpers (deterministic filtering, sorting and pagination)
# ---------------------------------------------------------------------------

_HOTELS_BY_ID = {hotel["id"]: hotel for hotel in HOTELS}
_TOURS_BY_ID = {tour["id"]: tour for tour in TOURS}
_VISAS_BY_ID = {visa["id"]: visa for visa in VISAS}


def _norm(value: str) -> str:
    """Case, accent and punctuation-insensitive comparison key."""

    folded = (
        unicodedata.normalize("NFKD", value)
        .encode("ascii", "ignore")
        .decode("ascii")
        .lower()
        .replace("\u2019", "'")
    )
    return "".join(char for char in folded if char.isalnum())


_COUNTRY_ALIASES: dict[str, tuple[str, ...]] = {
    "unitedarabemirates": ("uae", "emirates"),
    "saudiarabia": ("ksa",),
    "turkey": ("turkiye",),
}


def _country_matches(query_key: str, country: str) -> bool:
    if not query_key:
        return True
    place_key = _norm(country)
    if query_key in place_key:
        return True
    for canonical, aliases in _COUNTRY_ALIASES.items():
        if canonical in place_key:
            return any(alias in query_key for alias in aliases)
    return False


def _paginate(
    items: list[dict[str, Any]], page: int, limit: int
) -> tuple[list[dict[str, Any]], int, int, int]:
    total = len(items)
    start = (page - 1) * limit
    return items[start : start + limit], total, page, limit


def _hotel_price(hotel: dict[str, Any]) -> int:
    return min(room["price"]["amount"] for room in hotel["rooms"])


def _hotel_listing(hotel: dict[str, Any], nights: int | None) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": hotel["id"],
        "kind": "hotel",
        "title": hotel["title"],
        "city": hotel["city"],
        "country": hotel["country"],
        "rating": hotel["rating"],
        "priceFrom": _money(_hotel_price(hotel)),
        "imageUrl": None,
        "href": f"/stays/{hotel['id']}",
        "tags": list(hotel["tags"]),
    }
    if nights is not None:
        item["nights"] = nights
    return item


def list_hotels(
    *,
    city: str = "",
    guests: int | None = None,
    nights: int | None = None,
    sort: str = "rating",
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:
    city_key = _norm(city)
    matched: list[dict[str, Any]] = []
    for hotel in HOTELS:
        if city_key and city_key not in _norm(hotel["city"]):
            continue
        if guests is not None and not any(room["maxGuests"] >= guests for room in hotel["rooms"]):
            continue
        matched.append(hotel)

    if sort == "price":
        matched.sort(
            key=lambda hotel: (
                _hotel_price(hotel),
                -hotel["rating"],
                hotel["title"].lower(),
                hotel["id"],
            )
        )
    else:
        matched.sort(
            key=lambda hotel: (
                -hotel["rating"],
                _hotel_price(hotel),
                hotel["title"].lower(),
                hotel["id"],
            )
        )

    page_items, total, page, limit = _paginate(matched, page, limit)
    return {
        "items": [_hotel_listing(hotel, nights) for hotel in page_items],
        "total": total,
        "page": page,
        "limit": limit,
        "currency": CURRENCY,
        "sampleData": SAMPLE_DATA,
    }


def get_hotel(hotel_id: str) -> dict[str, Any] | None:
    hotel = _HOTELS_BY_ID.get(hotel_id)
    if hotel is None:
        return None
    return {
        "id": hotel["id"],
        "kind": "hotel",
        "title": hotel["title"],
        "city": hotel["city"],
        "country": hotel["country"],
        "address": hotel["address"],
        "rating": hotel["rating"],
        "reviewCount": hotel["reviewCount"],
        "amenities": list(hotel["amenities"]),
        "description": hotel["description"],
        "policies": dict(hotel["policies"]),
        "rooms": [
            {
                "id": room["id"],
                "name": room["name"],
                "description": room["description"],
                "maxGuests": room["maxGuests"],
                "price": dict(room["price"]),
                "breakfastIncluded": room["breakfastIncluded"],
                "refundable": room["refundable"],
            }
            for room in hotel["rooms"]
        ],
        "sampleData": SAMPLE_DATA,
    }


def _tour_listing(tour: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": tour["id"],
        "kind": "tour",
        "title": tour["title"],
        "city": tour["city"],
        "country": tour["country"],
        "nights": tour["nights"],
        "rating": tour["rating"],
        "priceFrom": _money(tour["price"]),
        "imageUrl": None,
        "href": f"/tours/{tour['id']}",
        "tags": list(tour["tags"]),
    }


def list_tours(
    *,
    category: str | None = None,
    country: str = "",
    nights: int | None = None,
    sort: str = "price",
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:
    country_key = _norm(country)
    matched: list[dict[str, Any]] = []
    for tour in TOURS:
        if category is not None and tour["category"] != category:
            continue
        if not _country_matches(country_key, tour["country"]):
            continue
        if nights is not None and tour["nights"] != nights:
            continue
        matched.append(tour)

    if sort == "rating":
        matched.sort(
            key=lambda tour: (
                -tour["rating"],
                tour["price"],
                tour["title"].lower(),
                tour["id"],
            )
        )
    else:
        matched.sort(
            key=lambda tour: (
                tour["price"],
                -tour["rating"],
                tour["title"].lower(),
                tour["id"],
            )
        )

    page_items, total, page, limit = _paginate(matched, page, limit)
    return {
        "items": [_tour_listing(tour) for tour in page_items],
        "total": total,
        "page": page,
        "limit": limit,
        "currency": CURRENCY,
        "sampleData": SAMPLE_DATA,
    }


def get_tour(tour_id: str) -> dict[str, Any] | None:
    tour = _TOURS_BY_ID.get(tour_id)
    if tour is None:
        return None
    return {
        "id": tour["id"],
        "kind": "tour",
        "title": tour["title"],
        "category": tour["category"],
        "country": tour["country"],
        "city": tour["city"],
        "nights": tour["nights"],
        "days": tour["days"],
        "rating": tour["rating"],
        "reviewCount": tour["reviewCount"],
        "priceFrom": _money(tour["price"]),
        "description": tour["description"],
        "tags": list(tour["tags"]),
        "itinerary": [
            {"day": index, "title": title, "description": description}
            for index, (title, description) in enumerate(tour["itinerary"], start=1)
        ],
        "inclusions": list(tour["inclusions"]),
        "exclusions": list(tour["exclusions"]),
        "departures": [
            {
                "date": departure["date"],
                "price": departure["price"],
                "seatsLeft": departure["seatsLeft"],
            }
            for departure in tour["departures"]
        ],
        "sampleData": SAMPLE_DATA,
    }


def _visa_listing(visa: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": visa["id"],
        "kind": "visa",
        "title": visa["title"],
        "country": visa["country"],
        "priceFrom": _money(visa["price"]),
        "imageUrl": None,
        "href": f"/visa/{visa['id']}",
        "tags": list(visa["tags"]),
    }


def list_visas(
    *,
    country: str = "",
    visa_type: str = "",
    sort: str = "price",
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:
    country_key = _norm(country)
    type_key = _norm(visa_type)
    matched: list[dict[str, Any]] = []
    for visa in VISAS:
        if not _country_matches(country_key, visa["country"]):
            continue
        if type_key:
            haystack = _norm(" ".join([visa["visaType"], visa["entryType"], *visa["tags"]]))
            if type_key not in haystack:
                continue
        matched.append(visa)

    # Visa products carry no rating; the deterministic default is price order.
    matched.sort(key=lambda visa: (visa["price"], visa["title"].lower(), visa["id"]))

    page_items, total, page, limit = _paginate(matched, page, limit)
    return {
        "items": [_visa_listing(visa) for visa in page_items],
        "total": total,
        "page": page,
        "limit": limit,
        "currency": CURRENCY,
        "sampleData": SAMPLE_DATA,
    }


def get_visa(visa_id: str) -> dict[str, Any] | None:
    visa = _VISAS_BY_ID.get(visa_id)
    if visa is None:
        return None
    return {
        "id": visa["id"],
        "kind": "visa",
        "title": visa["title"],
        "country": visa["country"],
        "countryCode": visa["countryCode"],
        "visaType": visa["visaType"],
        "entryType": visa["entryType"],
        "stayDays": visa["stayDays"],
        "validityDays": visa["validityDays"],
        "processingDays": visa["processingDays"],
        "price": _money(visa["price"]),
        "fees": dict(visa["fees"]),
        "requirements": list(visa["requirements"]),
        "steps": list(visa["steps"]),
        "documents": list(visa["documents"]),
        "sampleData": SAMPLE_DATA,
    }


# ---------------------------------------------------------------------------
# Visa inquiry inbox (in-process only; nothing leaves the server)
# ---------------------------------------------------------------------------

_INQUIRIES: OrderedDict[str, dict[str, Any]] = OrderedDict()
_INQUIRY_LOCK = Lock()


def record_visa_inquiry(
    *,
    visa_id: str,
    name: str,
    email: str,
    mobile: str,
    travel_date: str | None = None,
    travellers: int = 1,
    message: str = "",
) -> dict[str, Any]:
    """Store one validated inquiry in memory and return the public receipt."""

    now = datetime.now(UTC)
    received_at = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    with _INQUIRY_LOCK:
        sequence = len(_INQUIRIES) + 1
        inquiry_id = f"VINQ-{now.strftime('%Y%m%d')}-{sequence:04d}"
        while inquiry_id in _INQUIRIES:
            sequence += 1
            inquiry_id = f"VINQ-{now.strftime('%Y%m%d')}-{sequence:04d}"
        _INQUIRIES[inquiry_id] = {
            "inquiryId": inquiry_id,
            "visaId": visa_id,
            "name": name,
            "email": email,
            "mobile": mobile,
            "travelDate": travel_date,
            "travellers": travellers,
            "message": message,
            "consent": True,
            "receivedAt": received_at,
        }
        while len(_INQUIRIES) > MAX_INQUIRIES:
            _INQUIRIES.popitem(last=False)
    return {
        "inquiryId": inquiry_id,
        "receivedAt": received_at,
        "sampleData": SAMPLE_DATA,
    }


def stored_inquiry_count() -> int:
    """Diagnostic helper for tests; not exposed as an endpoint."""

    with _INQUIRY_LOCK:
        return len(_INQUIRIES)
