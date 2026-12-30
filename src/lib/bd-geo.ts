/**
 * Sample Bangladesh administrative geography (divisions, districts and
 * city zones) used by the signup form. Pure static data and lookups; values
 * are uppercase English names.
 */

/** A division and its districts (uppercase names). */
export type Division = { name: string; districts: string[] };

/** Division records with their districts, in display order. */
export const DIVISIONS: Division[] = [
  {
    name: "DHAKA",
    districts: [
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
    ],
  },
  {
    name: "CHATTOGRAM",
    districts: [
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
    ],
  },
  { name: "RAJSHAHI", districts: ["RAJSHAHI", "BOGURA", "PABNA", "SIRAJGANJ", "NAOGAON", "NATORE", "JOYPURHAT", "CHAPAINAWABGANJ"] },
  {
    name: "KHULNA",
    districts: ["KHULNA", "JASHORE", "SATKHIRA", "BAGERHAT", "JHENAIDAH", "MAGURA", "NARAIL", "KUSHTIA", "CHUADANGA", "MEHERPUR"],
  },
  { name: "BARISHAL", districts: ["BARISHAL", "PATUAKHALI", "BHOLA", "PIROJPUR", "BARGUNA", "JHALOKATI"] },
  { name: "SYLHET", districts: ["SYLHET", "MOULVIBAZAR", "HABIGANJ", "SUNAMGANJ"] },
  { name: "RANGPUR", districts: ["RANGPUR", "DINAJPUR", "THAKURGAON", "PANCHAGARH", "NILPHAMARI", "LALMONIRHAT", "KURIGRAM", "GAIBANDHA"] },
  { name: "MYMENSINGH", districts: ["MYMENSINGH", "JAMALPUR", "NETROKONA", "SHERPUR"] },
];

/** City zones keyed by uppercase district name (some districts have no zone list). */
export const ZONES: Record<string, string[]> = {
  DHAKA: ["DHANMONDI", "GULSHAN", "BANANI", "MIRPUR", "UTTARA", "MOTIJHEEL", "RAMNA", "TEJGAON", "BADDA", "KAFRUL", "KHILGAON", "PALLABI", "SAVAR"],
  CHATTOGRAM: ["KOTWALI", "PANCHLAISH", "HALISHAHAR", "BAYEZID", "DOUBLE MOORING", "PATENGA", "AGRABAD", "PAHARTALI", "BAKALIA", "SITAKUNDA"],
  "COX'S BAZAR": ["SADAR", "KOLATOLI", "TEKNAF", "UKHIYA", "RAMU", "CHAKARIA", "MAHESHKHALI"],
  SYLHET: ["SADAR", "ZINDABAZAR", "AMBERKHANA", "DAGHIRPAR", "BISWAMVARDPUR", "GOLAPGANG", "BEANIBAZAR", "KANAIGHAT"],
  RAJSHAHI: ["BOALIA", "MOTIHAR", "RAJPARA", "SHAHEB BAZAR", "PABA", "GODAGARI"],
  KHULNA: ["SONADANGA", "KHALISHPUR", "DAULATPUR", "BOYRA", "MOHAMMADPUR"],
  BARISHAL: ["SADAR", "KOTWALI", "BAND ROAD", "NATUN BAZAR", "BAKERGANJ"],
  RANGPUR: ["SADAR", "KOTWALI", "MAHIGANJ", "HARAGACH"],
  MYMENSINGH: ["SADAR", "KOTWALI", "CHARPARA", "TRISHAL"],
  GAZIPUR: ["SADAR", "JOYDEBPUR", "TONGI", "SREEPUR"],
  NARAYANGANJ: ["SADAR", "BANDAR", "RUPGANJ", "SONARGAON"],
  JASHORE: ["SADAR", "JHIKARGACHHA", "NOAPARA", "BAGHERPARA"],
  BOGURA: ["SADAR", "SHERPUR", "SHIBGANJ", "GABTALI"],
  CUMILLA: ["SADAR", "KANDIRPAR", "LAKSHAM", "CHAUDDAGRAM"],
};

/**
 * Districts belonging to the named division (case-sensitive uppercase lookup).
 * Returns `[]` for an unknown division.
 */
export function districtsOf(division: string): string[] {
  return DIVISIONS.find((d) => d.name === division)?.districts ?? [];
}

/**
 * City zones for an uppercase district name; falls back to `[district]` for
 * non-empty districts without a zone list, and `[]` for an empty/unknown one.
 */
export function zonesOf(district: string): string[] {
  return ZONES[district] ?? (district ? [district] : []);
}
