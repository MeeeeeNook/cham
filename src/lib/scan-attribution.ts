// No new identifier is collected. Classify the proof and known test context only.
export type ScanVia = 'qr'|'nfc';
export type ScanProvenance = 'qr_link'|'nfc_registered'|'nfc_simulated';
export type ScanProof = {fresh:boolean;virtual:boolean}|null;
export const scanAttribution=(proof:ScanProof, demoWorkshop:boolean, demoAccount:boolean):{via:ScanVia;provenance:ScanProvenance;testActivity:boolean}=>{
 const provenance=proof?.fresh?(proof.virtual?'nfc_simulated':'nfc_registered'):'qr_link';
 return {via:provenance==='qr_link'?'qr':'nfc',provenance,testActivity:demoWorkshop||demoAccount||provenance==='nfc_simulated'};
};
export function methodKey(via:ScanVia,provenance:ScanProvenance|null) {
 if(provenance==='nfc_simulated')return 'simulated';
 if(provenance==='nfc_registered')return 'registered';
 if(via==='qr')return 'link';
 return 'legacyNfc';
}
export const SCAN_METHODS = {
 link:['QR / đường dẫn','QR / link'],
 registered:['NFC đăng ký','Registered NFC'],
 simulated:['NFC mô phỏng','Simulated NFC'],
 legacyNfc:['NFC cũ, chưa phân loại','Legacy NFC, unclassified']
} as const;
