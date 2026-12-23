import test from 'node:test';
import assert from 'node:assert/strict';
import { rankKin } from '../src/lib/kin-rank';
import { workshopMatchesVillage, villageWorkshopPhoto } from '../src/lib/relevance';

const piece = (id: string, craft: string, fields: Partial<Record<'materials'|'technique'|'pattern'|'source'|'story',string>> = {}, v = 'village') => ({
  id, craft, workshopId: id, workshop: { villageId: v }, materials:'', technique:'', pattern:'', source:'', story:'', ...fields,
});
test('unrelated candidates cannot pad recommendations despite same village and generic story', () => {
  const vase = piece('vase','gom',{materials:'đất sét trắng',technique:'nung lò',pattern:'hoa sen',story:'đến từ một làng nghề truyền thống'});
  const cabinet = piece('cabinet','go',{materials:'kính gỗ MDF',technique:'lắp đặt',story:vase.story});
  const generic = piece('other','khac',{materials:'sản phẩm thủ công',story:vase.story});
  const pottery = piece('plate','gom');
  const pattern = piece('embroidered','theu',{pattern:'hoa sen'});
  const sharedWord = piece('woven','det',{pattern:'hoa cúc',materials:'sợi trắng'});
  const found = rankKin(vase,[vase,cabinet,generic,pottery,pattern,sharedWord],4);
  assert.deepEqual(new Set(found.map(x=>x.p.id)),new Set(['plate','embroidered']));
  assert.deepEqual(found.map(x=>x.why).sort(),['craft','pattern']);
  assert.equal(rankKin(vase,[cabinet,generic,sharedWord]).length,0);
});
test('unknown craft does not match itself, and substantial materials overlap is genuine', () => {
  const a=piece('a','khac',{materials:'tre'});
  assert.deepEqual(rankKin(a,[piece('b','khac'),piece('c','may',{materials:'tre'}),piece('d','go',{materials:'tre và gỗ'})]).map(x=>x.p.id),['c']);
  assert.equal(rankKin(piece('e','theu',{materials:'sợi bông hữu cơ'}),[piece('f','det',{materials:'bông hữu cơ'})])[0]?.why,'materials');
  assert.equal(rankKin(piece('g','gom',{technique:'làm thủ công truyền thống'}),[piece('h','go',{technique:'làm thủ công truyền thống'})]).length,0);
});
test('village association requires recognized province and matching specialized craft',()=>{
  const village={province:'Hà Nội',craft:'gom'};
  assert.ok(workshopMatchesVillage(village,{province:'Thành phố Hà Nội',craft:'gom'}));
  assert.ok(workshopMatchesVillage(village,{province:'HA NOI',craft:'gom'}));
  assert.ok(!workshopMatchesVillage(village,{province:'An Giang',craft:'gom'}));
  assert.ok(!workshopMatchesVillage(village,{province:'Hà Nội',craft:'go'}));
  assert.ok(!workshopMatchesVillage({province:'Không rõ',craft:'gom'},{province:'Không rõ',craft:'gom'}));
  assert.ok(!workshopMatchesVillage({province:'Hà Nội',craft:'khac'},{province:'Hà Nội',craft:'khac'}));
  assert.equal(villageWorkshopPhoto([{coverId:null,gallery:['gallery']},{coverId:'valid-cover'}]),'valid-cover');
  assert.equal(villageWorkshopPhoto([{coverId:null,gallery:['gallery']}]),'gallery');
  assert.equal(villageWorkshopPhoto([]),undefined);
});
