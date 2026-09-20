import React, { useState, useRef } from 'react';
import { ArrowLeft, MapPin, Phone, Bus, Building2, Shield, ChevronDown, ChevronUp, ExternalLink, AlertTriangle, Mail, FileText, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { stations } from '@/lib/stationData.js';
import { getRouteTimetableUrl } from '@/lib/routeTimetableLinks.js';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 }
});

const sexPolicyItems = [
  { title: '第一條：宗旨', content: '為維護職場性別工作權平等及提供員工與受服務對象免受性騷擾之工作及服務環境，依「性別工作平等法」、「性騷擾防治法」等相關法規，訂定本辦法並公開揭示。' },
  { title: '第三條：適用範圍', content: '適用於本單位各級主管對其所屬員工、員工相互間或員工與受服務對象間、員工遭任何人申訴之性騷擾事件。性騷擾之行為人如非本單位員工，本單位依法提供受害人行使權利之協助。' },
  { title: '第四條（一）性別工作平等法之性騷擾', content: '1. 員工於執行職務時，任何人以性要求、具有性意味或性別歧視之言詞或行為，造成敵意性、脅迫性或冒犯性之工作環境，致侵犯或干擾人格尊嚴、人身自由或影響工作表現。\n2. 僱主、各級主管利用工作上的權力、機會或方法，對員工或求職者為明示或暗示之性要求，作為勞務契約成立、存續、變更或報酬、考績、陞遷、降調、獎懲等之交換條件。' },
  { title: '第四條（二）性騷擾防治法之性騷擾', content: '係指性侵害犯罪以外，對他人實施違反其意願而與性或性別有關之行為，包含：\n1. 以順服或拒絕該行為作為獲得、喪失或減損工作、教育、訓練、服務等相關權益之條件。\n2. 以展示文字、圖畫、聲音、影像或以歧視、侮辱言行，損害他人人格尊嚴或造成心生畏怖、感受敵意或冒犯之情境。' },
  { title: '第七條：申訴處理委員會', content: '得組成申訴處理委員會，委員三至五人，其中女性委員應有二分之一以上之比例。委員由總經理就申訴個案指定本單位在職員工或選聘專家擔任。' },
  { title: '第八條：申訴方式', content: '申訴應以書面為之，得以口頭、電話、傳真、電子郵件等方式提出，但應以書面補正。申訴第四條第一款無時效限制；申訴第四條第二款應自事實發生之日起一年內向人事單位提出。' },
  { title: '第十條：保密原則', content: '本單位處理性騷擾申訴案件應以不公開方式為之，所有參與調查、評議之人員對於知悉之案件內容應予保密。' },
  { title: '第十一條：評議程序時效', content: '受理第四條第一款之性騷擾事件申訴應自提出起二個月內結案，必要時得延長一個月；受理第四條第二款之性騷擾事件應自申訴之日起七日內開始調查，並應於二個月內作成決定。' },
  { title: '第十八條：禁止報復', content: '本單位各級主管不得因員工提出申訴或協助他人申訴，而予以解僱、調職或為其他不利之處分，如經查明屬實，視情節輕重予以必要之處分。' },
  { title: '第十九條：懲處規定', content: '員工如經調查確有性騷擾之事實，視情節輕重予以申誡、小過、大過、調職、降級、解聘（僱）等懲處，涉及刑事責任時，得移送司法機關處理。' },
];

// 旅客運送契約條文
const contractArticles = [
  {
    num: '一、購買車票',
    items: [
      '（一）旅客得選擇以電子票證／行動支付或投現金方式搭車，並依公告票價及收費方式付費，於上、下車時刷卡／掃碼／投現。',
      '（二）持用優待票者，旅客應主動出示優待身分證明文件，以供查驗。未依規定使用優待票者，以搭乘該路線全程、全票票價補票。',
      '（三）優待票使用對象\n1. 老人、身心障礙者優待票及兒童票之規定\n（1）年滿65歲以上，持有國民身分證或敬老卡之老人。\n（2）持有身心障礙證明之身心障礙者及其必要陪伴者一人。\n（3）兒童票\nA. 免費：身高未滿115公分者，或身高滿115公分而未滿六歲，經出示身分證件者。\nB. 半票：身高滿115公分未滿150公分者，或身高滿150公分而未滿十二歲，經出示身分證件者。\nC. 免費乘車之兒童，須由已購買全票或成年之旅客陪同，每一旅客以二位免費兒童同行為限，逾限者，應購買半票。\nD. 上開免費乘車之兒童規定，如係搭乘行經國道之公車路線且有佔位者，應購買半票。\n2. 學生、外籍老人優待票之規定\n（1）具正式學籍並持有有效期間內學生證之學生。\n（2）外籍人士年滿六十五歲以上持有證件之老人。',
      '（四）電子票證（含敬老卡等社福卡）使用規則詳如「高雄市市區公車電子票證／行動支付使用說明」。',
    ],
  },
  {
    num: '二、補票',
    items: [
      '（一）旅客無票乘車或持用失效票，應自旅客起程站補收票價；如無正當理由，並得加收百分之五十（隨相關規定調整）票價。',
      '（二）未到目的站提早刷卡，且造成票價短收者，應補足差額。',
      '（三）旅客誤乘班車時，本公司應按誤乘里程補收票價，並免費送回原起程站或與原定路線距離最近之銜接站，其原購車票須經站車人員簽字並註明「路程錯誤」方可延期有效，如旅客不願回起程或銜接站者，其誤乘路段之票價與原購票價發生差額時，應分別補收或退還。',
    ],
  },
  {
    num: '三、旅客有下列情形之一者，本公司得拒絕其搭乘',
    items: [
      '（一）身患傳染病或流行疫情期間不配合政府政策要求者。',
      '（二）兒童過於幼小無人護送者。',
      '（三）酗酒或狀似瘋癲者。',
      '（四）攜帶違禁品、危險品、易生變壞或破損之物品、不潔或易污損他物之物品、厭惡品。',
      '（五）無障礙公車輪椅區限乘輪椅（含電動輪椅），如無法以車上設備固定、尺寸過大有影響旅客通行與乘車安全之虞者、重量過重致升降設備及渡板有操作安全疑慮者，得拒絕其乘車。',
      '（六）攜帶小動物\n1. 所攜帶小動物（貓、狗、寵物鳥、龜、兔、魚蝦等），佔位者得比照半票收費，但有下列情形之一，業者得拒絕其攜帶乘車，並退還票價全數：\n● 足以妨害公共安全、衛生防疫（家禽類：雞、鴨、鵝）與安寧者。\n● 未用籠、簍、網盛裝者。\n● 散發異味者。\n● 具有侵害性、危險性者。\n2. 須自備籠、簍、網盛裝，每位購票旅客以攜帶一件為限，其體積以不超過27立方公寸（長30公分、寬30公分、高30公分為原則），另甲類低地板公車得放寬至不超過99立方公寸（長55公分、寬45公分、高40公分為原則）。\n3. 應就近置放身邊妥慎照顧，不得置放於車廂通道；盛裝小動物之籠、簍、網，須確保包裝完固無糞便、液體漏出之虞；旅客違反上開情事經站車人員勸阻無效者，得請其下車並不予退還車資。\n4. 視覺、聽覺、肢體功能障礙者攜帶之導盲犬、導聾犬、肢體輔助犬，或導盲犬、導聾犬、肢體輔助犬專業訓練人員於執行訓練時攜帶之幼犬不在此限。',
    ],
  },
  {
    num: '四、旅客乘車規定',
    items: [
      '（一）旅客請於站牌處候車，於班車進站時，請提前舉手招呼至車輛打方向燈示意即將停靠為止。',
      '（二）搭車時應握穩扶桿、勿隨意走動、勿緊靠車門站立及將頭手伸出車外，下車請提早按鈴，並待車輛停妥後，再離座下車。',
      '（三）公車行駛於一般道路時，旅客乘坐於與駕駛員並列、前後車門及安全門之第1排座位、最末排中間及其他前方未設座椅之前向座位，應繫安全帶。',
      '（四）公車行駛於高速公路、快速公路時，旅客均應繫安全帶。',
      '（五）應禮讓老弱婦孺先就座。',
      '（六）車廂內禁止吸菸、嚼食檳榔。',
      '（七）遇有緊急事故，請依駕駛人員之引導及操作說明使用安全設備。',
      '（八）未滿6歲兒童須成人陪同並注意其乘坐安全。',
      '（九）車廂內避免飲食，如為飲水、服藥及嬰幼兒飲食（含哺乳或餵食副食品）除外，共同維護車輛清潔。',
    ],
  },
  {
    num: '五、班車行車規定',
    items: [
      '（一）班車之行駛路線圖（含停靠站）及行車班距於站牌標示，均按路線行駛、停靠及按時發車。但如遇集會地區、臨時交通管制區致無法通行，機械故障、氣候變化致無法行駛，或其他必要情況，得加以調整變更，並適時於車站或大眾媒體公告。',
      '（二）班車於中途非因可歸責於旅客之事由（如路阻、交通事故、車輛故障等），致不能運送旅客到目的地時，本公司應依下列規定辦理：\n1. 旅客願在停行站位下車者，其未行經路段之票價應予退還。\n2. 旅客願在停行站位等候搭乘下次班車者，得免費改搭下次班車。\n3. 旅客願在停行站位等候搭乘其他可到達其目的地之班車者，得免費改搭其他路線班車。\n4. 旅客願返回原起程站者，應免費載運回原起程站，並退還全程票價。',
    ],
  },
  {
    num: '六、行李攜帶及行車事故賠償',
    items: [
      '（一）旅客隨身攜帶之行李及小件物品，能置於座位下或行李架上而不妨礙其他旅客者，得攜帶上車，並應自行保管。',
      '（二）旅客攜帶行李，每件重量不得超過30公斤，體積較大以150立方公寸，長度以車廂能容納不妨礙行車安全及旅客上下為限，超過其限制者，得拒絕承運。',
      '（三）旅客攜帶車身折疊後尺寸長寬高合計在220公分以下之非動力式腳踏車，免加收費用；惟須隨時注意其他旅客上下車動線並自負保管責任。',
      '（四）本公司遇有行車事故，致旅客傷害、死亡或財物毀損、喪失時，應負損害賠償責任。其損害賠償金額得依「汽車運輸業行車事故損害賠償金額及醫療補助費發給辦法」規定辦理。',
      '（五）旅客所受損害超過前項賠償規定者，得依民法及其他法律請求賠償。',
      '（六）前項行車事故經證明係因不可抗力或因旅客之故意、過失所致者，本公司不負損害賠償責任。',
    ],
  },
  {
    num: '七、旅客毀損本公司公車及車站各項設備者，應依法負損賠償責任。',
    items: [],
  },
  {
    num: '八、誤點處理',
    items: [
      '本公司因路阻或其他事故致可能造成之運送遲延（誤點）時，除應立即採行補救措施適時調整接替外，應及時公告旅客週知。前項因故造成運送遲延（誤點）時，得經協議解決相關問題，若協議不成得依相關法令規定辦理。',
    ],
  },
  {
    num: '九、本公司客車上均有標示服務電話，並於車站及客車上置備旅客意見箱以便於旅客申訴或改進服務建議。',
    items: [],
  },
  {
    num: '十、本公司服務缺失致造成旅客權益受損，除先由本公司查明改進外，旅客亦得向公路主管機關、消費者保護機關、團體等申訴，俾求衡平合理之解決。',
    items: [],
  },
  {
    num: '十一、本契約如有未盡事宜，悉依其他相關法令、習慣、誠信原則處理。',
    items: [],
  },
];

// 電子票證說明
const eticketsArticles = [
  { num: '一、實施時間', content: '自 2026年3月1日起。' },
  { num: '二、付費方式', content: '本市公車全部路線皆實施電子票證或行動支付上、下車均須刷卡或掃 QRCode乘車碼（使用通勤月票上、下車亦須刷卡或掃 QRCode乘車碼）。\n1. 電子票證：一卡通、悠遊卡、愛金卡、定期套票（含時數型）、通勤月票、本市發行之社福卡（敬老卡、博愛卡、博愛陪同卡、仁愛卡）、兒童卡、數位學生證、高雄學生認同卡及其他縣市發行優惠卡種。\n2. 行動支付：一卡通 iPASS MONEY、悠遊付（EasyWallet）、iCashPay、街口支付、TWQR 乘車碼、定期套票（含時數型）QRCode及通勤月票 QRCode等。' },
  { num: '三、收費標準', content: '1. 全票卡種：一般身分別及學生卡（效期外）。\n2. 半票卡種：\n（1）其他縣市年滿65歲以上或持有身心障礙手冊或身心障礙證明之民眾可向戶籍地所在縣市申請半票優惠卡種。\n（2）本市發行兒童卡及國小數位學生證、博愛陪伴卡（需跟隨博愛卡使用）、其他縣市發行之半票卡種，及本市發行博愛卡點數用罄時。\n3. 學生票卡種：限具有照片且在效期內之數位學生證及高雄學生認同卡及本市發行仁愛卡點數用罄時。\n4. 高雄市社福卡：設籍高雄市年滿65歲以上年長者或年滿55歲以上原住民、持有身心障礙手冊或身心障礙證明市民及低收入戶家庭中高職以上學生，可洽本市社會局申請敬老卡、博愛卡（必要陪伴者可申請博愛陪伴卡）、仁愛卡，搭乘本市公車、船、輕軌及捷運、多元計程車等公共運輸可享有優惠。\n5. 定期套票（含時數型）及通勤月票：定期票效期內可無限次免費搭乘相應方案內公車路線，不另收費。\n6. 現金收費：\n（1）免費對象：兒童未滿六歲者，主動出示身分證件，得免費，每一旅客以兩名免費兒童為限，超過之兒童以半票計價。\n（2）半票對象：年滿65歲以上年長者、持有身心障礙手冊或身心障礙證明之民眾及6歲以上、未滿12歲之兒童，主動出示身分證件，得購買半票。' },
  { num: '四、計費方式', content: '1. 里程段次市區公車（適用市區公車、捷運及輕軌接駁公車、幹線公車等）\n（1）里程8公里以內收一段票，全票15元，學生票10元（投現15元），半票8元。\n（2）超過8公里以上收兩段票。\n（3）社福卡：敬老卡不扣點（免費搭乘）；博愛卡里程8公里以內扣8點，超過8公里以上加扣8點（共16點）；仁愛卡里程8公里以內扣1點，超過8公里以上扣2點；當社福卡點數用罄時則改扣電子錢包內儲值金額。\n2. 里程計費公路客運（適用編號4碼之長途公車）：\n（1）里程8公里以內收基本里程票價，全票26元，半票13元。\n（2）超過8公里後每公里加收3.12元（如有行經國道部分則每公里加收1.79元），採四捨五入計算；半票則以全票五折後四捨五入計算。\n（3）學生票比照全票收費。\n3. 里程計費國道快線（適用高旗快線 E25、E28、E32等長途公車）\n（1）里程8公里以內收基本里程票價，全票32元，半票16元。\n（2）超過8公里後每公里加收3.94元（如有行經國道則每公里加收1.79元），採四捨五入計算；半票則以全票五折後四捨五入計算。\n（3）學生票比照全票收費。\n4. JOY公車（適用 H11、H12、H21、H22、H31）\n（1）里程15公里以內收一段票，全票15元，半票8元。\n（2）超過15公里以上每7公里加收一段票。' },
  { num: '五、使用注意事項及補票交易', content: '1. 上車時：卡內或行動支付帳戶內之餘額需大於或等於本次基本里程票價方可搭乘。\n2. 搭乘高雄市公車上、下車均須刷卡或掃 QRCode乘車碼，如下車未完成刷卡或掃 QRCode乘車碼，則視為逃票，且電子票證將會鎖卡，需補扣解卡費用15元方能解卡。\n3. 忘記刷卡或掃 QRCode乘車碼後補付車資方式如下：\n（1）電子票證：本市全部公車路線採車上自動解卡並收取手續費15元；本市社福卡採扣社福點數。\n（2）行動支付：如下車未完成刷QRCode乘車碼，旅客所持行動支付帳戶將於該班次結束，由後台自動比對交易資料，逕行於後台補扣解碼手續費15元。\n4. 搭乘本市公車遭鎖卡之票卡，恐無法搭乘外縣市公車路線、捷運、臺鐵、渡輪等公共運具，為維護搭乘權益，下車請確實刷卡。' },
  { num: '六、公車相關優惠', content: '1. 「里程計費路線自付額上限60元優惠」：使用電子票證或行動支付，搭乘里程計費公車或 JOY公車路線（含 E01、E02、E25、E28、E32）享有單趟自付票價上限60元優惠，本市社福卡不併用本優惠。\n2. 「YouBike2.0轉乘公車優惠」：使用一卡通電子票證或一卡通 MONEY 搭乘本市公車，並於1小時內轉乘公共自行車之使用者，提供雙向轉乘5元優惠。\n3. 「199高雄公車暢遊月票」：定期票效期內可無限次免費搭乘高雄市區公車（不含國道快線、JOY 公車路線及里程計費公路客運路線），另附贈 YouBike 2.0(E) 不限次數每趟前30分鐘免費騎乘。\n4. 「高雄市區399通勤月票及南高屏 999 通勤月票」：定期票效期內可無限次免費搭乘市區公車及公路客運（含快線、JOY 公車、小黃公車，不含雙層巴士）及其他多種運具。' },
];

// 行動電源安全注意事項
const powerBankItems = [
  {
    num: '一、適用範圍',
    items: [
      '1. 僅規範為手機等電子產品充電之行動電源，不包含其他含鋰電池產品。',
      '2. 不適用航空運輸（已有國際規範），以及民眾單獨託運貨物。',
    ],
  },
  {
    num: '二、出門前請注意',
    items: [
      '1. 選購合格產品：請購買有檢驗合格標章或符合國際安全標準的行動電源。',
      '2. 遵守容量限制：依各運具規定，攜帶符合容量上限的行動電源。',
      '3. 異常電池不要帶：若行動電源有膨脹、漏液、破損或異味，請勿再使用，並妥善回收處理，也不要帶上車（船）。',
    ],
  },
  {
    num: '三、搭乘途中注意事項',
    subSections: [
      {
        title: '攜帶與放置',
        items: [
          '1. 一定要隨身攜帶：行動電源不得放入託運行李。',
          '2. 請妥善個別包裝行動電源，避免碰撞、摔落或接觸金屬製品。',
        ],
      },
      {
        title: '使用方式',
        items: [
          '1. 使用行動電源充電時請保持通風，避免放在包包或密閉空間，也不要無人看管。',
          '2. 搭乘運具期間，避免長時間使用行動電源。',
          '3. 行動電源充電時，避免供電給電子產品；使用電子產品時，避免同時用行動電源充電，以免過熱。',
          '4. 勿自行使用延長線或多孔插座同時充二個以上行動電源或電子產品。',
        ],
      },
    ],
  },
  {
    num: '四、發生異常時怎麼辦',
    items: ['若發現行動電源冒煙、過熱、異味或起火，請立刻通知車長、服務人員或駕駛，並配合處理。'],
  },
  {
    num: '五、責任提醒',
    items: ['旅客因不當使用或保管行動電源造成事故，須依法負相關責任。'],
  },
  {
    num: '六、自訂規定',
    items: ['各運具主管機關及業者，可依本注意事項內容，訂定更具體的執行或宣導規定。'],
  },
];

const NAV_ITEMS = [
  { id: 'about', label: '關於港都' },
  { id: 'sex-policy', label: '性騷擾防治' },
  { id: 'contract', label: '旅客運送契約' },
  { id: 'powerbank', label: '行動電源安全' },
  { id: 'stations', label: '站場資訊' },
];

function StationCard({ station, delay, isElderly }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div {...fadeUp(delay)} className="h-full">
      <Card className="border border-border/60 shadow-sm hover:shadow-md transition-shadow h-full flex flex-col">
        <div className={cn("h-1.5 rounded-t-xl bg-gradient-to-r", station.colorBar)} />
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>{station.name}</CardTitle>
            </div>
            <Badge variant="secondary" className="shrink-0 text-xs">{station.routes.length} 路線</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col flex-1 gap-3">
          <div className="flex items-start gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-primary/70" />
            <span className={cn(isElderly ? "text-base" : "text-sm")}>{station.address}</span>
          </div>
          <div className="space-y-1">
            {station.phone.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-muted-foreground">
                <Phone className="w-4 h-4 shrink-0 text-primary/70" />
                <a href={`tel:${p.replace(/[^0-9]/g, '')}`} className={cn("hover:text-primary transition-colors", isElderly ? "text-base" : "text-sm")}>{p}</a>
              </div>
            ))}
          </div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-primary hover:text-primary/80 transition-colors w-fit"
          >
            <Bus className="w-4 h-4" />
            <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>
              {expanded ? '收起路線' : '查看營運路線'}
            </span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {expanded && (
            <div className="space-y-1.5 border-t pt-3">
              {station.routes.map((r, i) => {
                const url = getRouteTimetableUrl(r.number);
                return (
                  <div key={i} className="flex items-start gap-2">
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold shrink-0 mt-0.5 bg-slate-100 text-blue-800 hover:bg-blue-100 border-0 rounded-full px-3 py-1 inline-flex items-center hover:text-blue-900 hover:underline cursor-pointer transition-colors"
                      >
                        {r.number}
                      </a>
                    ) : (
                      <Badge className="text-xs shrink-0 mt-0.5 bg-primary/10 text-primary hover:bg-primary/20 border-0">{r.number}</Badge>
                    )}
                    <span className={cn("text-muted-foreground leading-snug", isElderly ? "text-sm" : "text-xs")}>{r.desc}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function AboutStations() {
  const { isElderly } = useElderlyMode();
  const sectionRefs = {
    about: useRef(null),
    'sex-policy': useRef(null),
    contract: useRef(null),
    powerbank: useRef(null),
    stations: useRef(null),
  };

  const scrollTo = (id) => {
    sectionRefs[id]?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 md:py-10 space-y-10">

      {/* Back + Header */}
      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span className={cn(isElderly ? "text-base" : "text-sm")}>返回首頁</span>
        </Link>
        <motion.div {...fadeUp(0)} className="text-center">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 mb-3">
            <Bus className="w-4 h-4" />
            <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl")}>
            關於港都
          </h1>
          <p className={cn("text-muted-foreground mt-2", isElderly ? "text-lg" : "text-base")}>
            公司簡介、乘客服務條款與站場資訊
          </p>
        </motion.div>
      </div>

      {/* 錨點導覽列 */}
      <motion.div {...fadeUp(0.05)} className="sticky top-16 z-30 bg-white/90 backdrop-blur-sm border border-border/50 rounded-2xl shadow-sm p-1.5 flex flex-wrap gap-1 justify-center">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            onClick={() => scrollTo(item.id)}
            className={cn(
              "rounded-xl px-3 py-1.5 font-medium transition-colors hover:bg-primary/10 hover:text-primary",
              isElderly ? "text-sm" : "text-xs"
            )}
          >
            {item.label}
          </button>
        ))}
      </motion.div>

      {/* Banner */}
      <motion.div {...fadeUp(0.08)} className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-blue-700 to-sky-500 h-36 md:h-48 flex items-center justify-center">
        <div className="text-center text-white px-6 relative z-10">
          <h2 className={cn("font-bold mb-1", isElderly ? "text-2xl" : "text-xl")}>承先啟後．開創新局</h2>
          <p className={cn("opacity-90", isElderly ? "text-lg" : "text-base")}>深耕高雄逾半世紀，與市民同行</p>
        </div>
        <div className="absolute -bottom-6 -right-6 w-36 h-36 bg-white/10 rounded-full" />
        <div className="absolute -top-8 -left-8 w-28 h-28 bg-white/10 rounded-full" />
      </motion.div>

      {/* ① 公司簡介 */}
      <div ref={sectionRefs.about} className="scroll-mt-32">
        <motion.div {...fadeUp(0.1)}>
          <Card className="border border-border/60 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </div>
                <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>公司簡介</CardTitle>
              </div>
            </CardHeader>
            <CardContent className={cn("space-y-4 leading-relaxed text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
              <div className="bg-blue-50/60 rounded-xl p-4 border border-blue-100">
                <p className="font-semibold text-blue-800 mb-1 text-base">承先啟後 創造新局</p>
                <p>
                  經營76年的「高雄市公車處」，於2014年元旦起走入歷史，由駕駛長合資共股組成的「港都汽車客運股份有限公司」接續上路。公車處民營化計畫將車輛資產轉投資，市府仍持有41%股份，公司則由民營彈性經營。
                </p>
              </div>
              <p>
                港都客運於2013年9月29日假高雄市公車處大禮堂舉行股東臨時會，共選出9位董事及3位監察人，並召開董事會，推選<strong className="text-foreground">賴文泰</strong>擔任港都客運公司董事長。賴文泰董事長為國立成功大學交通管理科學博士，曾擔任高雄市交通局長，現任教於文藻外語大學國際企業管理系，對於高雄市的公共運輸與客運經營有長期研究與了解。
              </p>
              <p>
                民營化後的港都客運由市府以車輛作價投資與公車處員工合資認股成立，交通局核定40條路線委由營運，並接續承租小港站、前鎮站、建軍站、左南站與加昌站等五場站。
              </p>
              <p>
                港都客運秉持<strong className="text-foreground">「承先啟後」</strong>的精神，期許在有限資源下，做更靈活、有效率的運作，與高雄市7家民營客運公司、132條公車路線共同<strong className="text-foreground">「開創新局」</strong>，提供市民完整、密集、便捷的公車運輸路網。
              </p>
              <p>
                2017年引進2輛快充式電動公車，經試行半年後，於2018年1月逐批引進電動公車投入營運。目前電動公車營運里程已達<strong className="text-foreground">500萬公里</strong>，減少了150噸二氧化碳排放，相當於種16萬棵樹，攜手市民共同節能減碳。
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* ② 性騷擾防治措施 */}
      <div ref={sectionRefs['sex-policy']} className="scroll-mt-32">
        <motion.div {...fadeUp(0.15)}>
          <Card className="border border-amber-200/80 shadow-sm bg-amber-50/20">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-amber-600" />
                </div>
                <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>性騷擾防治措施申訴及懲戒辦法</CardTitle>
              </div>
            </CardHeader>
            <CardContent className={cn("space-y-6 text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
              <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-sm">
                <p className="font-semibold text-foreground mb-3">申訴聯絡方式</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex items-start gap-2">
                    <Phone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground mb-0.5">申訴專線</p>
                      <a href="tel:0736619861002" className="font-medium text-foreground hover:text-primary transition-colors">(07)366-1986 #1002</a>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground mb-0.5">傳真號碼</p>
                      <p className="font-medium text-foreground">(07)366-1955</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Mail className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground mb-0.5">申訴信箱</p>
                      <a href="mailto:yuhuan@gdbus.com.tw" className="font-medium text-foreground hover:text-primary transition-colors break-all">yuhuan@gdbus.com.tw</a>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                <p className="font-semibold text-amber-800 mb-2">禁止工作場所性騷擾聲明</p>
                <p className="leading-relaxed">
                  港都汽車客運股份有限公司依據性別工作平等法第13條、工作場所性騷擾防治措施申訴及懲戒辦法訂定準則第4條暨性騷擾防治法第7條及性騷擾防治準則第4條之規定，特頒布此一禁止工作場所性騷擾之書面聲明，為本單位所有員工提供免於性騷擾侵擾之工作環境，<strong className="text-amber-800">絕不容忍任何性騷擾行為</strong>。本單位將對所有申訴案件進行深入而迅速之調查，並對申訴內容儘可能採取保密措施。
                </p>
              </div>
              <div className="space-y-3">
                <p className="font-semibold text-foreground">辦法重點條文</p>
                <div className="space-y-2">
                  {sexPolicyItems.map((item, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 border border-border/50">
                      <p className="font-medium text-foreground mb-1">{item.title}</p>
                      <p className="leading-relaxed whitespace-pre-line">{item.content}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-amber-100/60 rounded-xl p-4 border border-amber-200 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  如您感覺遭到性騷擾侵害，或目睹及聽聞此類事件發生，請立即通知本公司行政部門或透過上方申訴信箱提出申訴。本單位絕對禁止對通報此類事件者有任何報復之行為。
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* ③ 旅客運送契約 */}
      <div ref={sectionRefs.contract} className="scroll-mt-32">
        <motion.div {...fadeUp(0.17)}>
          <Card className="border border-blue-200/80 shadow-sm bg-blue-50/10">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>旅客運送契約</CardTitle>
                  <p className={cn("text-muted-foreground mt-0.5", isElderly ? "text-sm" : "text-xs")}>高雄市巿區汽車旅客運送契約（含電子票證/行動支付使用說明）</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className={cn("space-y-4 text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
              <div className="space-y-3">
                {contractArticles.map((article, i) => (
                  <div key={i} className="bg-white rounded-lg p-4 border border-border/50">
                    <p className="font-semibold text-foreground mb-2">{article.num}</p>
                    {article.items.map((item, j) => (
                      <p key={j} className="leading-relaxed whitespace-pre-line mb-2 last:mb-0">{item}</p>
                    ))}
                  </div>
                ))}
              </div>

              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 text-xs text-blue-800">
                民國115年03月25日
              </div>

              {/* 電子票證說明 */}
              <div className="mt-6">
                <p className={cn("font-bold text-foreground mb-3", isElderly ? "text-lg" : "text-base")}>
                  高雄市市區公車電子票證暨行動支付使用說明
                </p>
                <div className="space-y-3">
                  {eticketsArticles.map((article, i) => (
                    <div key={i} className="bg-white rounded-lg p-4 border border-border/50">
                      <p className="font-semibold text-foreground mb-2">{article.num}</p>
                      <p className="leading-relaxed whitespace-pre-line">{article.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-sky-50 rounded-xl p-4 border border-sky-200 flex items-start gap-3">
                <ExternalLink className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-sky-800 mb-1">115年03月01日起調整票價</p>
                  <a
                    href="https://www.tbkc.gov.tw/Service/PublicTransport/gogo123"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 hover:underline"
                  >
                    交通便利包－公車票價資訊（2026年3月1日起調整）
                  </a>
                  <span className="ml-1 text-xs text-sky-500">（將開啟外部網站）</span>
                </div>
              </div>

              <a
                href="http://www.gdbus.com.tw/service/terms.htm"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                查看官方原始頁面
                <span className="text-muted-foreground">（將開啟外部網站）</span>
              </a>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* ④ 行動電源安全注意事項 */}
      <div ref={sectionRefs.powerbank} className="scroll-mt-32">
        <motion.div {...fadeUp(0.19)}>
          <Card className="border border-yellow-200/80 shadow-sm bg-yellow-50/10">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-yellow-100 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>旅客搭乘公共運輸攜帶行動電源安全注意事項</CardTitle>
                  <p className={cn("text-muted-foreground mt-0.5", isElderly ? "text-sm" : "text-xs")}>Safety Tips for Passengers Carrying Power Banks on Public Transportation</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className={cn("space-y-3 text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
              {powerBankItems.map((section, i) => (
                <div key={i} className="bg-white rounded-lg p-4 border border-border/50">
                  <p className="font-semibold text-foreground mb-2">{section.num}</p>
                  {section.items && section.items.map((item, j) => (
                    <p key={j} className="leading-relaxed mb-1 last:mb-0">{item}</p>
                  ))}
                  {section.subSections && section.subSections.map((sub, k) => (
                    <div key={k} className="mt-2">
                      <p className="font-medium text-foreground/80 mb-1">▸ {sub.title}</p>
                      {sub.items.map((item, j) => (
                        <p key={j} className="leading-relaxed mb-1 last:mb-0 pl-3">{item}</p>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
              <a
                href="http://www.gdbus.com.tw/service/terms3.htm"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline text-xs mt-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                查看官方原始頁面
                <span className="text-muted-foreground">（將開啟外部網站）</span>
              </a>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* ⑤ 站場資訊 */}
      <div ref={sectionRefs.stations} className="scroll-mt-32 space-y-5">
        <motion.div {...fadeUp(0.2)}>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
            <h2 className={cn("font-bold text-foreground", isElderly ? "text-2xl" : "text-xl")}>站場資訊</h2>
          </div>
          <p className={cn("text-muted-foreground ml-12", isElderly ? "text-base" : "text-sm")}>
            點擊各站場卡片可展開查看詳細路線資訊
          </p>
        </motion.div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stations.map((station, i) => (
            <StationCard key={station.name} station={station} delay={0.22 + i * 0.05} isElderly={isElderly} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <motion.div {...fadeUp(0.5)} className="text-center pb-6">
        <p className={cn("text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
          總公司：811 高雄市楠梓區外環西路111號 ｜ 服務專線：(07)366-1986
        </p>
        <a
          href="http://www.gdbus.com.tw/about/station.htm"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline mt-1"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className={cn(isElderly ? "text-base" : "text-sm")}>查看官方網站</span>
        </a>
      </motion.div>
    </div>
  );
}