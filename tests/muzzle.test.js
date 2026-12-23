import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BARREL_Y as AJAX_Y, buildAjaxParts } from '../scripts/make-ajax.mjs';
import { buildAlabaiParts } from '../scripts/make-alabai.mjs';
import { buildAmnestyParts } from '../scripts/make-amnesty.mjs';
import { buildApparitionParts } from '../scripts/make-apparition.mjs';
import { buildBaldEagleParts } from '../scripts/make-bald-eagle.mjs';
import { buildWardenParts, buildChesapeakeParts, buildPizdetsParts } from '../scripts/make-warden.mjs';
import { buildBreakthroughParts } from '../scripts/make-breakthrough.mjs';
import { buildArchangelParts } from '../scripts/make-archangel.mjs';
import { BARREL_Y as ASHURA_Y, buildAshuraParts } from '../scripts/make-ashura.mjs';
import { buildCatahoulaParts } from '../scripts/make-catahoula.mjs';
import { buildChinookParts } from '../scripts/make-chinook.mjs';
import { buildChaosParts } from '../scripts/make-chaos.mjs';
import { BARREL_Y, buildChaoParts } from '../scripts/make-chao.mjs';
import { BARREL_Y as CRUSHER_Y, buildCrusherParts } from '../scripts/make-crusher.mjs';
import { buildAmstaffParts } from '../scripts/make-amstaff.mjs';
import { buildCrashParts } from '../scripts/make-crash.mjs';
import { BARREL_Y as BURYA_BARREL_Y, buildBuryaParts } from '../scripts/make-burya.mjs';
import { buildCatahoulaParts } from '../scripts/make-catahoula.mjs';
import { buildChaosParts } from '../scripts/make-chaos.mjs';
import { BARREL_Y, buildChaoParts } from '../scripts/make-chao.mjs';
import { buildHammerParts } from '../scripts/make-comrades-hammer.mjs';
import { buildCoronationParts } from '../scripts/make-coronation.mjs';
import { BARREL_Y as DIAN_Y, buildDianParts } from '../scripts/make-dian.mjs';
import { buildDoomDoomParts } from '../scripts/make-doom-doom.mjs';
import { buildCrimeStopperParts } from '../scripts/make-crime-stopper.mjs';
import { buildDyingNightParts } from '../scripts/make-dying-night.mjs';
import { BARREL_Y as EREBUS_Y, buildErebusParts } from '../scripts/make-erebus.mjs';
import { BARREL_Y as GRAD_Y, buildGradParts } from '../scripts/make-grad.mjs';
import { buildOFiveParts } from '../scripts/make-o-five.mjs';
import { buildOverwatchParts } from '../scripts/make-overwatch.mjs';
import { buildSparkyParts } from '../scripts/make-sparky.mjs';
import { buildBorzayaParts } from '../scripts/make-borzaya.mjs';
import { buildGritParts } from '../scripts/make-grit.mjs';
import { buildGrisGrisParts } from '../scripts/make-gris-gris.mjs';
import { BARREL_Y as GUILLOTINE_Y, buildGuillotineParts } from '../scripts/make-guillotine.mjs';
import { buildGuillotineXmod2Parts } from '../scripts/make-guillotine-xmod2.mjs';
import { BARREL_Y as HERCULES_Y, buildHerculesParts } from '../scripts/make-hercules.mjs';
import { BARREL_Y as HYPERCRITICAL_Y, buildHypercriticalParts } from '../scripts/make-hypercritical.mjs';
import { buildKappaParts } from '../scripts/make-kappa.mjs';
import { buildKappaXmod2Parts } from '../scripts/make-kappa-xmod2.mjs';
import { BARREL_Y as POZHAR_Y, buildPozharParts } from '../scripts/make-pozhar.mjs';
import { buildPozharXmod2Parts } from '../scripts/make-pozhar-xmod2.mjs';
import { buildKongouParts, buildLibertyParts, buildPlanBParts, buildPrideParts, buildSeraphParts } from '../scripts/make-liberty.mjs';
import { BARREL_Y as IGLA_Y, BARREL_Z as IGLA_Z, buildIglaParts } from '../scripts/make-igla.mjs';
import { BARREL_Y as PALICA_Y, BARREL_Z as PALICA_Z, buildPalicaParts } from '../scripts/make-palica.mjs';
import { buildSovereignParts } from '../scripts/make-sovereign.mjs';
import { buildOrderParts } from '../scripts/make-order.mjs';
import { BARREL_Y as SATARA_Y, BARREL_Z as SATARA_Z, buildSataraParts } from '../scripts/make-satara.mjs';
import { buildTesteraParts, BARREL_Y as TESTERA_Y, BARREL_Z as TESTERA_Z } from '../scripts/make-testera.mjs';
import { buildDezerterParts } from '../scripts/make-dezerter.mjs';
import { buildLaikaParts } from '../scripts/make-laika.mjs';
import { buildLexingtonParts } from '../scripts/make-lexington.mjs';
import { buildXmod2Parts } from '../scripts/make-lexington-xmod2.mjs';
import { buildLizzieParts } from '../scripts/make-lizzie.mjs';
import { buildMajestyParts } from '../scripts/make-majesty.mjs';
import { BARREL_Y as NOWAKI_Y, buildNowakiParts } from '../scripts/make-nowaki.mjs';
import { buildDoradaParts, buildNueParts, buildRiskitParts, buildTaxesParts } from '../scripts/make-nue.mjs';
import { BARREL_Y as MASAMUNE_Y, buildMasamuneParts } from '../scripts/make-masamune.mjs';
import { buildMalorianParts } from '../scripts/make-malorian.mjs';
import { BARREL_Y as METEL_BARREL_Y, buildMetelParts } from '../scripts/make-metel.mjs';
import { buildMoronLabeParts } from '../scripts/make-moron-labe.mjs';
import { BARREL_Y as NEKOMATA_Y, buildNekomataParts } from '../scripts/make-nekomata.mjs';
import { buildNovaParts } from '../scripts/make-nova.mjs';
import { buildOmahaParts } from '../scripts/make-omaha.mjs';
import { BARREL_Y as OSPREY_Y, buildOspreyParts } from '../scripts/make-osprey.mjs';
import { BARREL_Y as OVERTURE_Y, buildOvertureParts } from '../scripts/make-overture.mjs';
import { buildOgouParts } from '../scripts/make-ogou.mjs';
import { buildPitBullParts } from '../scripts/make-pit-bull.mjs';
import { buildPistolParts } from '../scripts/make-pistol.mjs';
import { BARREL_Y as PULSAR_BARREL_Y, buildBuzzsawParts, buildPulsarParts } from '../scripts/make-pulsar.mjs';
import { BARREL_Y as QUASAR_BARREL_Y, buildQuasarParts } from '../scripts/make-quasar.mjs';
import { buildPrejudiceParts } from '../scripts/make-prejudice.mjs';
import { BARREL_Y as RASETSU_Y, buildRasetsuParts } from '../scripts/make-rasetsu.mjs';
import { buildRaygunParts } from '../scripts/make-raygun.mjs';
import { buildRookParts } from '../scripts/make-rook.mjs';
import { buildRoscoParts } from '../scripts/make-rosco.mjs';
import { buildFenrirParts } from '../scripts/make-fenrir.mjs';
import { buildFoxhoundParts } from '../scripts/make-foxhound.mjs';
import { buildProblemSolverParts } from '../scripts/make-problem-solver.mjs';
import { BARREL_Y as SARATOGA_Y, buildSaratogaParts } from '../scripts/make-saratoga.mjs';
import { buildScorchParts } from '../scripts/make-scorch.mjs';
import { buildTaiganParts } from '../scripts/make-taigan.mjs';
import { buildRaijuParts } from '../scripts/make-raiju.mjs';
import { BARREL_Y as SENKO_Y, buildSenkoParts } from '../scripts/make-senko.mjs';
import { BARREL_Y as SOR22_Y, buildSor22Parts } from '../scripts/make-sor22.mjs';
import { BARREL_Y as SHINGEN_Y, buildShingenParts } from '../scripts/make-shingen.mjs';
import { buildShingenMk5Parts } from '../scripts/make-shingen-mk5.mjs';
import { BARREL_Y as SHIGURE_Y, buildShigureParts } from '../scripts/make-shigure.mjs';
import { buildTamayuraParts } from '../scripts/make-tamayura.mjs';
import { buildTyconParts } from '../scripts/make-tycon.mjs';
import { BARREL_Y as KYUBI_Y, buildKyubiParts } from '../scripts/make-kyubi.mjs';
import { buildKyubiXmod2Parts } from '../scripts/make-kyubi-xmod2.mjs';
import { buildHawkParts } from '../scripts/make-hawk.mjs';
import { buildCarmenParts } from '../scripts/make-carmen.mjs';
import { BARREL_Y as UMBRA_Y, buildUmbraParts } from '../scripts/make-umbra.mjs';
import { buildUmbraXmod2Parts } from '../scripts/make-umbra-xmod2.mjs';
import { buildUnityParts } from '../scripts/make-unity.mjs';
import { buildYinglongParts } from '../scripts/make-yinglong.mjs';
import { buildGenjirohParts, buildSkippyParts, buildYukimuraParts } from '../scripts/make-yukimura.mjs';
import { BARREL_Y as ACHILLES_Y, buildAchillesParts } from '../scripts/make-achilles.mjs';
import { buildAchillesXmod2Parts } from '../scripts/make-achilles-xmod2.mjs';
import { buildWidowMakerParts } from '../scripts/make-widow-maker.mjs';
import { BARREL_Y as COPPERHEAD_Y, buildCopperheadParts } from '../scripts/make-copperhead.mjs';
import { buildPsalmParts } from '../scripts/make-psalm.mjs';
import { buildDividedParts } from '../scripts/make-divided.mjs';
import { buildSidewinderParts } from '../scripts/make-sidewinder.mjs';
import { buildYashaParts } from '../scripts/make-yasha.mjs';
import { BARREL_Y as CARNAGE_Y, buildCarnageParts } from '../scripts/make-carnage.mjs';
import { buildGutsParts } from '../scripts/make-guts.mjs';
import { buildMoxParts } from '../scripts/make-mox.mjs';
import { buildBloodyMariaParts } from '../scripts/make-bloody-maria.mjs';
import { buildHeadsmanParts } from '../scripts/make-headsman.mjs';
import { BARREL_Y as TACTICIAN_Y, buildTacticianParts } from '../scripts/make-tactician.mjs';
import { BARREL_Y as DEFENDER_Y, buildDefenderParts } from '../scripts/make-defender.mjs';
import { buildWildDogParts } from '../scripts/make-wild-dog.mjs';
import { BARREL_Y as MA70_Y, buildMa70Parts } from '../scripts/make-ma70.mjs';
import { buildMa70Xmod2Parts } from '../scripts/make-ma70-xmod2.mjs';
import { BARREL_Y as MK31_Y, buildMk31Parts } from '../scripts/make-mk31.mjs';

/** 총구 앞에서 총열 높이로 곧게 들여다봤을 때 처음 닿는 부품과 그 깊이 */
function lookInto(parts, y, z = 0.003) {
  const front = Math.max(...parts.map(({ geometry }) =>
    new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position')).max.x));
  const ray = new THREE.Raycaster(new THREE.Vector3(front + 1, y, z), new THREE.Vector3(-1, 0, 0));
  const hits = parts.flatMap(({ name, geometry }) =>
    ray.intersectObject(new THREE.Mesh(geometry)).map(({ distance }) => ({ name, depth: distance - 1 })));
  return hits.sort((a, b) => a.depth - b.depth)[0];
}

describe('총구', () => {
  it.each([
    ['슬로토매틱', buildPistolParts, 0.68],
    ['유니티', buildUnityParts, 367 / 520],
    ['여왕 폐하', buildMajestyParts, 367 / 520],
    ['리버티', buildLibertyParts, 181 / 289],
    ['콩고', buildKongouParts, 181 / 289],
    ['플랜 B', buildPlanBParts, 181 / 289],
    ['프라이드', buildPrideParts, 181 / 289],
    ['세라프', buildSeraphParts, 181 / 289],
    ['렉싱턴', buildLexingtonParts, 280 / 405],
    ['다잉 나이트', buildDyingNightParts, 280 / 405],
    ['렉싱턴 X-MOD2', buildXmod2Parts, 280 / 405],
    ['룩', buildRookParts, 280 / 405],
    ['AR 레이건 슈프림 9000', buildRaygunParts, 280 / 405],
    ['누에', buildNueParts, 291 / 376],
    ['라 칭고나 도라다', buildDoradaParts, 291 / 376],
    ['데스 앤 택스', buildTaxesParts, 291 / 376],
    ['리스크잇', buildRiskitParts, 291 / 376],
    ['타마유라', buildTamayuraParts, 246 / 290],
    ['말로리안 암즈 3516', buildMalorianParts, -62 / 542],
    ['말로리안 오버추어', buildOvertureParts, OVERTURE_Y],
    ['크래시', buildCrashParts, OVERTURE_Y],
    ['아크엔젤', buildArchangelParts, OVERTURE_Y],
    ['앰네스티', buildAmnestyParts, OVERTURE_Y],
    ['로스코', buildRoscoParts, OVERTURE_Y],
    ['애퍼리션', buildApparitionParts, 54.8 / 83],
    ['카오스', buildChaosParts, 492 / 740],
    ['오마하', buildOmahaParts, 560 / 540],
    ['리지', buildLizzieParts, 560 / 540],
    ['타이콘', buildTyconParts, 218 / 276],
    ['연소', buildScorchParts, 52.5 / 80],
    ['HA-4 그리트', buildGritParts, 480 / 540],
    ['카타훌라', buildCatahoulaParts, 480 / 540],
    ['차오', buildChaoParts, BARREL_Y],
    ['오고우', buildOgouParts, BARREL_Y],
    ['워든', buildWardenParts, 96 / 270],
    ['유키무라', buildYukimuraParts, 27.6 / 80],
    ['스키피', buildSkippyParts, 27.6 / 80],
    ['겐지로', buildGenjirohParts, 27.6 / 80],
    ['DR5 노바', buildNovaParts, 200 / 620],
    ['둠 둠', buildDoomDoomParts, 200 / 620],
    ['쓰나미 카파', buildKappaParts, 95 / 900],
    ['카파 X-MOD2', buildKappaXmod2Parts, 50 / 900],
    ['크라임 스토퍼', buildCrimeStopperParts, 95 / 900],
    ['메텔', buildMetelParts, METEL_BARREL_Y],
    ['타이간', buildTaiganParts, METEL_BARREL_Y],
    ['대머리 독수리', buildBaldEagleParts, METEL_BARREL_Y],
    ['DR-12 퀘이사', buildQuasarParts, QUASAR_BARREL_Y],
    ['그리스-그리스', buildGrisGrisParts, QUASAR_BARREL_Y],
    ['RT-46 부르야', buildBuryaParts, BURYA_BARREL_Y],
    ['동무의 망치', buildHammerParts, BURYA_BARREL_Y],
    ['라이카', buildLaikaParts, BURYA_BARREL_Y],
    ['코로네이션', buildCoronationParts, BURYA_BARREL_Y],
    ['시구레', buildShigureParts, SHIGURE_Y],
    ['DS1 펄서', buildPulsarParts, PULSAR_BARREL_Y],
    ['버즈소', buildBuzzsawParts, PULSAR_BARREL_Y],
    ['에레보스', buildErebusParts, EREBUS_Y],
    ['사라토가', buildSaratogaParts, SARATOGA_Y],
    ['펜리르', buildFenrirParts, SARATOGA_Y],
    ['프로블럼 솔버', buildProblemSolverParts, SARATOGA_Y],
    ['아라사카 센코 LX', buildSenkoParts, SENKO_Y],
    ['라이쥬', buildRaijuParts, SENKO_Y],
    ['버짓 암즈 기요틴', buildGuillotineParts, GUILLOTINE_Y],
    ['버짓 암즈 기요틴 X-MOD2', buildGuillotineXmod2Parts, GUILLOTINE_Y],
    ['G-58 디안', buildDianParts, DIAN_Y],
    ['잉롱', buildYinglongParts, DIAN_Y],
    ['아라사카 HJSH-18 마사무네', buildMasamuneParts, MASAMUNE_Y],
    ['프레쥬디스', buildPrejudiceParts, MASAMUNE_Y],
    ['신겐', buildShingenParts, SHINGEN_Y],
    ['신겐 마크 V', buildShingenMk5Parts, SHINGEN_Y],
    ['미드나이트 암즈 SOR-22', buildSor22Parts, SOR22_Y],
    ['체서피크', buildChesapeakeParts, 96 / 270],
    ['피즈데츠', buildPizdetsParts, 96 / 270],
    ['노코타 NDI 오스프레이', buildOspreyParts, OSPREY_Y],
    ['밀리테크 M251S 아약스', buildAjaxParts, AJAX_Y],
    ['모론 라베', buildMoronLabeParts, AJAX_Y],
    ['핏불', buildPitBullParts, AJAX_Y],
    ['아라사카 노와키', buildNowakiParts, NOWAKI_Y],
    ['헤라클레스 3AX', buildHerculesParts, HERCULES_Y],
    ['밀리테크 M-179E 아킬레스', buildAchillesParts, ACHILLES_Y],
    ['위도우 메이커', buildWidowMakerParts, ACHILLES_Y],
    ['아킬레스 X-MOD2', buildAchillesXmod2Parts, ACHILLES_Y],
    ['하이퍼크리티컬', buildHypercriticalParts, HYPERCRITICAL_Y],
    ['쓰나미 큐비', buildKyubiParts, KYUBI_Y],
    ['큐비 X-MOD2', buildKyubiXmod2Parts, KYUBI_Y],
    ['호크', buildHawkParts, KYUBI_Y],
    ['치누크', buildChinookParts, KYUBI_Y],
    ['DA8 움브라', buildUmbraParts, UMBRA_Y],
    ['움브라 X-MOD2', buildUmbraXmod2Parts, UMBRA_Y],
    ['카르멘', buildCarmenParts, UMBRA_Y],
    ['테크트로니카 SPT32 그라드', buildGradParts, GRAD_Y],
    ['오버워치', buildOverwatchParts, GRAD_Y],
    ['오’파이브', buildOFiveParts, GRAD_Y],
    ['스파키', buildSparkyParts, GRAD_Y],
    ['보르자야', buildBorzayaParts, GRAD_Y],
    ['코퍼헤드', buildCopperheadParts, COPPERHEAD_Y],
    ['시편 11:6', buildPsalmParts, COPPERHEAD_Y],
    ['사이드와인더', buildSidewinderParts, COPPERHEAD_Y],
    ['디바이디드 위 스탠드', buildDividedParts, COPPERHEAD_Y],
    ['쓰나미 네코마타', buildNekomataParts, NEKOMATA_Y],
    ['브레이크스루', buildBreakthroughParts, NEKOMATA_Y],
    ['폭스하운드', buildFoxhoundParts, NEKOMATA_Y],
    ['쓰나미 라세츠', buildRasetsuParts, RASETSU_Y],
    ['쓰나미 아슈라', buildAshuraParts, ASHURA_Y],
    ['야샤', buildYashaParts, ASHURA_Y],
    ['버짓 암즈 카니지', buildCarnageParts, CARNAGE_Y],
    ['목스', buildMoxParts, CARNAGE_Y],
    ['거츠', buildGutsParts, CARNAGE_Y],
    ['로스토빅 DB-4 이글라 왼쪽 총열', buildIglaParts, IGLA_Y, -IGLA_Z],
    ['로스토빅 DB-4 이글라 오른쪽 총열', buildIglaParts, IGLA_Y, IGLA_Z],
    ['소베린', buildSovereignParts, IGLA_Y, IGLA_Z],
    ['로스토빅 DB-2 사타라 왼쪽 총열', buildSataraParts, SATARA_Y, -SATARA_Z],
    ['로스토빅 DB-2 사타라 오른쪽 총열', buildSataraParts, SATARA_Y, SATARA_Z],
    ['오더', buildOrderParts, SATARA_Y, SATARA_Z],
    ['로스토빅 DB-2 테스테라 왼쪽 총열', buildTesteraParts, TESTERA_Y, -TESTERA_Z],
    ['로스토빅 DB-2 테스테라 오른쪽 총열', buildTesteraParts, TESTERA_Y, TESTERA_Z],
    ['데저터', buildDezerterParts, TESTERA_Y, TESTERA_Z],
    ['로스토빅 DB-4 팔리카 왼쪽 총열', buildPalicaParts, PALICA_Y, -PALICA_Z],
    ['로스토빅 DB-4 팔리카 오른쪽 총열', buildPalicaParts, PALICA_Y, PALICA_Z],
    ['테크트로니카 VST-37 포자르', buildPozharParts, POZHAR_Y],
    ['알라바이', buildAlabaiParts, POZHAR_Y],
    ['포자르 X-MOD2', buildPozharXmod2Parts, POZHAR_Y],
    ['택티션', buildTacticianParts, TACTICIAN_Y],
    ['헤즈맨', buildHeadsmanParts, TACTICIAN_Y],
    ['블러디 마리아', buildBloodyMariaParts, TACTICIAN_Y],
    ['밀리테크 크러셔', buildCrusherParts, CRUSHER_Y],
    ['아메리칸 스태퍼드셔 테리어', buildAmstaffParts, CRUSHER_Y],
    ['컨스티튜셔널 암즈 M2067 디펜더', buildDefenderParts, DEFENDER_Y],
    ['와일드 도그', buildWildDogParts, DEFENDER_Y],
    ['미드나이트 암즈 MA70 HB', buildMa70Parts, MA70_Y],
    ['MA70 HB X-MOD2', buildMa70Xmod2Parts, MA70_Y],
    ['밀리테크 MK. 31 HMG', buildMk31Parts, MK31_Y],
  ])('%s: 막혀 있지 않고 안쪽 깊은 곳까지 뚫려 있다', (_, build, y, z) => {
    const hit = lookInto(build(), y, z);
    expect(hit.name).toBe('void');
    expect(hit.depth).toBeGreaterThan(0.06);
  }, 20000); // 모델 만들기가 느린 배포 서버에서도 제한 시간을 넘기지 않게 한다
});
