import React from 'react';
import { ArrowLeft, Shield, Phone, Mail, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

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

export default function SexualHarassmentPrevention() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <Link to="/info-center" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className={cn(isElderly ? "text-base" : "text-sm")}>返回資訊專區</span>
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <div className="inline-flex items-center gap-2 bg-amber-100 text-amber-700 rounded-full px-4 py-1.5 mb-3">
          <Shield className="w-4 h-4" />
          <span className={cn("font-medium", isElderly ? "text-base" : "text-sm")}>港都汽車客運</span>
        </div>
        <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
          性騷擾防治措施申訴及懲戒辦法
        </h1>
      </motion.div>

      <Card className="border border-amber-200/80 shadow-sm bg-amber-50/20">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center">
              <Shield className="w-5 h-5 text-amber-600" />
            </div>
            <CardTitle className={cn(isElderly ? "text-xl" : "text-lg")}>申訴聯絡方式</CardTitle>
          </div>
        </CardHeader>
        <CardContent className={cn("space-y-6 text-muted-foreground", isElderly ? "text-base" : "text-sm")}>
          <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-sm">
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
    </div>
  );
}