import assert from 'node:assert/strict';
import {test} from 'node:test';
import {scanAttribution,methodKey} from '../src/lib/scan-attribution';
test('only fresh signed proof classifies NFC; simulated or known demo context remains test',()=>{
 assert.deepEqual(scanAttribution(null,false,false),{via:'qr',provenance:'qr_link',testActivity:false});
 assert.deepEqual(scanAttribution({fresh:false,virtual:true},false,false),{via:'qr',provenance:'qr_link',testActivity:false});
 assert.deepEqual(scanAttribution({fresh:true,virtual:true},false,false),{via:'nfc',provenance:'nfc_simulated',testActivity:true});
 assert.deepEqual(scanAttribution({fresh:true,virtual:false},false,false),{via:'nfc',provenance:'nfc_registered',testActivity:false});
 assert(scanAttribution(null,true,false).testActivity);
 assert(scanAttribution({fresh:true,virtual:false},false,true).testActivity);
 assert.equal(methodKey('nfc',null),'legacyNfc');
 assert.equal(methodKey('qr',null),'link');
});
