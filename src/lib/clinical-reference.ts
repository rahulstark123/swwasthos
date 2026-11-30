// SAMPLE reference lists for UI development only.
// These are NOT clinical decision support. Real allergy, interaction and dose checks
// need a licensed drug database, and the full ICD-10 list should be loaded from an official source.

export type DrugRef = {
  name: string;
  strengths: string[];
  drugClass: string;
  // Allergy groups this drug belongs to, matched against a patient's recorded allergy substances.
  allergyGroups: string[];
};

export const sampleDrugs: DrugRef[] = [
  { name: "Amoxicillin", strengths: ["250 mg", "500 mg"], drugClass: "Antibiotic (penicillin)", allergyGroups: ["Penicillin"] },
  { name: "Amoxicillin + Clavulanate", strengths: ["625 mg"], drugClass: "Antibiotic (penicillin)", allergyGroups: ["Penicillin"] },
  { name: "Azithromycin", strengths: ["250 mg", "500 mg"], drugClass: "Antibiotic (macrolide)", allergyGroups: [] },
  { name: "Cotrimoxazole", strengths: ["480 mg", "960 mg"], drugClass: "Antibiotic (sulfonamide)", allergyGroups: ["Sulfa drugs"] },
  { name: "Paracetamol", strengths: ["500 mg", "650 mg"], drugClass: "Analgesic / antipyretic", allergyGroups: [] },
  { name: "Ibuprofen", strengths: ["200 mg", "400 mg"], drugClass: "NSAID", allergyGroups: ["NSAID", "Aspirin"] },
  { name: "Aspirin", strengths: ["75 mg", "150 mg"], drugClass: "Antiplatelet / NSAID", allergyGroups: ["Aspirin", "NSAID"] },
  { name: "Telmisartan", strengths: ["20 mg", "40 mg", "80 mg"], drugClass: "Antihypertensive (ARB)", allergyGroups: [] },
  { name: "Amlodipine", strengths: ["2.5 mg", "5 mg", "10 mg"], drugClass: "Antihypertensive (calcium channel blocker)", allergyGroups: [] },
  { name: "Metformin", strengths: ["500 mg", "850 mg", "1000 mg"], drugClass: "Antidiabetic (biguanide)", allergyGroups: [] },
  { name: "Glimepiride", strengths: ["1 mg", "2 mg"], drugClass: "Antidiabetic (sulfonylurea)", allergyGroups: [] },
  { name: "Atorvastatin", strengths: ["10 mg", "20 mg", "40 mg"], drugClass: "Lipid-lowering (statin)", allergyGroups: [] },
  { name: "Pantoprazole", strengths: ["20 mg", "40 mg"], drugClass: "Proton pump inhibitor", allergyGroups: [] },
  { name: "Cetirizine", strengths: ["5 mg", "10 mg"], drugClass: "Antihistamine", allergyGroups: [] },
  { name: "Adapalene gel", strengths: ["0.1%"], drugClass: "Topical retinoid", allergyGroups: [] },
];

export const findDrug = (name: string) => sampleDrugs.find((d) => d.name.toLowerCase() === name.trim().toLowerCase());

export type IcdRef = { code: string; label: string };

export const sampleIcd10: IcdRef[] = [
  { code: "I10", label: "Essential (primary) hypertension" },
  { code: "E11.9", label: "Type 2 diabetes mellitus without complications" },
  { code: "E78.5", label: "Hyperlipidaemia, unspecified" },
  { code: "I25.9", label: "Chronic ischaemic heart disease, unspecified" },
  { code: "J06.9", label: "Acute upper respiratory infection, unspecified" },
  { code: "J45.9", label: "Asthma, unspecified" },
  { code: "B34.9", label: "Viral infection, unspecified" },
  { code: "R50.9", label: "Fever, unspecified" },
  { code: "R51", label: "Headache" },
  { code: "G43.9", label: "Migraine, unspecified" },
  { code: "K21.9", label: "Gastro-oesophageal reflux disease without oesophagitis" },
  { code: "A09", label: "Gastroenteritis and colitis of unspecified origin" },
  { code: "N39.0", label: "Urinary tract infection, site not specified" },
  { code: "M54.5", label: "Low back pain" },
  { code: "L70.0", label: "Acne vulgaris" },
];

export const commonInvestigations = [
  "Complete blood count",
  "HbA1c",
  "Fasting blood glucose",
  "Lipid profile",
  "Kidney function test",
  "Liver function test",
  "Thyroid profile",
  "Urine routine",
  "ECG",
  "Chest X-ray",
];

export const instructionLanguages = ["English", "Hindi", "Spanish", "French", "Arabic"];

export const frequencies = [
  "1-0-0 (morning)",
  "0-1-0 (afternoon)",
  "0-0-1 (night)",
  "1-0-1 (morning & night)",
  "1-1-1 (three times a day)",
  "SOS (as needed)",
];
