// Sample BD administrative data used by the registration form (refine with the full dataset later).

export type Division = { name: string; districts: string[] };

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

export function districtsOf(division: string): string[] {
  return DIVISIONS.find((d) => d.name === division)?.districts ?? [];
}

export function zonesOf(district: string): string[] {
  return ZONES[district] ?? (district ? [district] : []);
}
