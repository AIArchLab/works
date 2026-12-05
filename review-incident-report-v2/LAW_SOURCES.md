# 三條時限的法條原文與出處（2026-12-05 自 law.fsc.gov.tw 讀取）

## A1 與 A2：保險業通報重大偶發事件之範圍申報程序及其他應遵循事項（115.02.23 修正）
出處：https://law.fsc.gov.tw/LawContent.aspx?id=GL004241

第二點前言：「所謂重大偶發事件指下列事件足以影響保險業信譽、或危及保險業正常營運、或金融秩序情事者（如附件）：」
第二點第一項第七款：「（七）發生資通安全事件。」
第三點第（二）款：「前點第一項第七款且造成客戶權益受損之重大偶發事件，保險業負責人應於確認後三十分鐘內，以電話向保險局通報。」
第三點第（三）款：「保險業負責人應於發生重大偶發事件之次日起，於七個營業日內函報詳細資料（包括調查內容、處理方式及改善措施）或後續處理情形（含電子檔）。」
第三點第（一）款：「保險業負責人應儘速以電話向金融監督管理委員會保險局（以下簡稱保險局）報告。」（無分鐘數）

第二點第二項：「前項重大偶發事件，非僅以損失金額為絕對要件，雖未造成任何金額損失之非量化事件，惟有影響保險業信譽、或危及保險業正常營運、或金融秩序者，亦屬之。」
本版處理：保險業新增必填欄位「是否足以影響信譽、危及正常營運或金融秩序」；選「否」時 A 線不成立並提示人工判定。

要點：A1 的 30 分鐘從「確認」起算，且只限第二點第一項第七款（資通安全事件）加客戶權益受損。A2 的 7 個營業日從「發生」次日起算，適用所有重大偶發事件。

## B：金融監督管理委員會指定非公務機關個人資料檔案安全維護辦法（第 6 條）
出處：https://law.fsc.gov.tw/LawContent.aspx?id=GL000933
原文句：「非公務機關遇有重大個人資料事故者，應依附件格式於七十二小時內通報本會。但於其他法令另有規定時，並應依各該法令之規定辦理。」
注意：這句沒有寫 72 小時的起算點。工具暫以「發現時間」起算，並已在畫面備註「條文未明訂起算點，請與法遵確認」。審查時請特別看這一點是否有其他官方解釋。

## 營業日／假日
工具內建 115、116 年（2026、2027）人事行政總處辦公日曆（data.gov.tw 資料集 14718）；其他年度為推算並有警示。「營業日」在規定中未定義，工具以週一到週五扣除政府假日計算。


---
# 新增：銀行業（金融機構）與證券期貨業（2026-12-05 自 law.fsc.gov.tw 讀取）

## 銀行業等「金融機構」：金融機構通報重大偶發事件之範圍申報程序及其他應遵循事項（115.02.06 修正）
出處：https://law.fsc.gov.tw/LawContent.aspx?id=GL002087
第一點：「所稱金融機構指金融控股公司、本國銀行、外國銀行及大陸地區銀行在臺分行、信用合作社、票券金融公司、信用卡業務機構、電子支付機構、外籍移工匯兌公司、中華郵政股份有限公司、財金資訊股份有限公司、財團法人金融聯合徵信中心、財團法人台灣金融研訓院、中華民國信用合作社聯合社南區聯合資訊處理中心。」
第二點第一項第（七）款：「發生資通安全事件，且造成客戶權益受損或影響機構健全營運。」
第三點第（二）款：「前點第一項第七款之重大偶發事件，金融機構應於確認後三十分鐘內，先以電話向銀行局通報，再儘速續以網際網路申報系統辦理通報。」
第三點第（一）款：銀行局通報電話 02-89691294，申報網址 https://ebank.banking.gov.tw（程式代號 WB020W）。
第三點第（三）款：「除前點第一項第九款之重大偶發事件外，金融機構應依下列方式儘速向中央銀行及中央存款保險公司通報。」中央銀行電話 02-23571433；中央存款保險公司信箱 mcr@cdic.gov.tw（限金控、本國銀行、外國銀行及大陸地區銀行在臺分行、信用合作社、中華郵政）。
第三點第（四）款：信用合作社應同時知會地方主管機關。
第三點第（五）款：「金融機構應於通報重大偶發事件之次日起，於七個營業日內函報詳細資料（包括調查內容、處理方式及改善措施）或後續處理情形。」
銀行業第二點沒有保險業那樣的前言；第七款本身已含「且造成客戶權益受損或影響機構健全營運」。第二點第三項：「金融控股公司或本國銀行海外及大陸地區子銀行或分支機構通報事件範圍，除第一項第八款免通報外，應由金融控股公司或本國銀行總行辦理通報事宜。」第三點第（五）款但書：「但外籍移工匯兌公司所通報事件，經銀行局評估並通知無須函報者，不在此限。」（兩項本工具未模型化，已在畫面註明。）
本版處理：銀行業選「客戶權益受損或影響機構健全營運」＝否時，不成立第七款，A1、A2 不成立，提示人工判定是否屬第十一款其他重大事件。
重要差異（與保險業相比）：(1) 30 分鐘的觸發條件多了「影響機構健全營運」；(2) 7 個營業日從「通報之次日」起算，不是「發生次日」；(3) 通報對象是銀行局，另須通報央行與存保。
個資 72 小時：同 GL000933 第 6 條（該辦法第 2 條把銀行業、證券業、期貨業、保險業等都列為「非公務機關」），條文未寫起算點。

## 證券商／期貨商（目前工具未支援，僅列已讀到的原文，供審查者判斷是否正確）
證券商通報重大偶發事件應遵循事項（112.11.02）https://law.fsc.gov.tw/LawContent.aspx?id=GL003760
- 第三點：重大資通安全事件（第二點第一項第六款）「應依『證券期貨市場資通安全事件通報應變作業注意事項』及臺灣證券交易所股份有限公司『證券商通報重大資安事件之範圍申報程序及其他應遵循事項』等規定辦理」；其他重大偶發事件循附件程序儘速向證交所、櫃買中心或證券商公會通報，由其轉報金管會。
- 第四點：「證券商應於通報重大偶發事件之次日起，於七個營業日內向證交所、櫃買中心或證券商公會函報詳細資料……若因不可抗力情事致無法於七個營業日內函報者，經通報證交所、櫃買中心或證券商公會同意後，得延後函報期限。」
- 第二點前言：重大偶發事件須「足以影響證券商信譽、危及證券商正常營運、造成客戶權益受損或影響金融秩序」。
期貨商通報重大偶發事件應遵循事項（112.12.07）https://law.fsc.gov.tw/LawContent.aspx?id=GL003801：結構同上，對象為期交所。
證券期貨市場資通安全事件通報應變作業注意事項 https://law.fsc.gov.tw/LawContent.aspx?id=GL002786
- 肆、一：「證券期貨業者於發生影響客戶權益或正常營運之資訊服務異常事件或資通安全事件，應於知悉事件 30 分鐘內至通報系統，辦理事件初步通報。」（起算點是「知悉」，管道是通報系統。例外：肆、四「因網路或電力中斷等事由，致無法於通報系統完成前述通報作業時，請先行以電話方式向主管機關證期局及相關單位辦理事件通報，待網路通訊恢復正常後，仍須至通報系統補登錄通報資訊」；參、一：業者因故無法於通報系統通報時，可直接通報證期局負責監理該業者之業務組。）
- 肆、二：「於查明事件後，應儘速辦理事件正式通報」；肆、三：「事件處理完成後，應辦理事件解除通報」。
未驗證：證交所公開簡報稱正式通報「24 小時內」、解除通報「3 日內」，上列 law.fsc.gov.tw 原文寫「儘速」。這可能是交易所規章另有規定，不能認定兩者衝突，是否適用不確定；證交所「證券商通報重大資安事件之範圍申報程序及其他應遵循事項」的原文我沒能從官方網站取得（只找到第三方轉載），因此證券期貨業暫不實作，選單中為停用項目。

## 其他行業（票券、信用卡、電子支付等）
銀行業規則第一點已把票券金融公司、信用卡業務機構、電子支付機構、金控等納入「金融機構」，目前工具的銀行選項即涵蓋這些對象；但這些機構是否另有專屬規則（例如電子支付機構的資安事件規定）我尚未逐條查證。

## v2.3 additions
- PDPA Article 12 (current, pdpc.gov.tw/News_Content/100/299/): a breach of the Act that results in personal data being stolen, leaked, altered or otherwise compromised; notice by suitable means once established. The 114.11.11 amendment (notice on becoming aware) is not in force; the in-force text governs.
- Enforcement Rules Article 22: notice is immediate; content must include the facts and the measures taken.
- GL000933 Article 6: the 72 hour deadline for a major incident. No starting point is stated, so the tool only gives a conservative estimate from discovery and compliance confirms.
- GL002087 point 2(1) item 7 and point 3(1) vs (3): the 30 minute call applies only to item 7; the central bank / CDIC notice applies to major incidental events other than item 9, CDIC only to the listed institutions.

## v2.4 additions
- GL002087 point 2(1) item 9: (1) a fine of NT$1 million equivalent or more, or another major sanction, imposed by the local authority; (2) inspection results that mention further measures, reserving the right to impose administrative fines, a rating downgrade and the like, so that a major sanction is likely. Point 3(3) excludes item 9 events from the Central Bank and CDIC notice.
- GL000933 Article 6 and the official annex "Personal Data Breach Report and Record Form": the form field reads "after discovering the personal data leak". The Article itself states no starting point. Holidays are counted; unknown fields may be filled "unknown" and updated later.

## v2.5 additions
- GL000933 Article 6 gives no starting point for the 72 hours. The official annex field reads "after discovering the personal data leak", so the tool has a separate optional field for that time and labels any stand-in provisional.

## v2.6 additions
- GL002087 point 2(1) item 9 applies only where the head office of a financial holding company or domestic bank learns of the event at its overseas or mainland China subsidiary or branch; both limbs refer to the local authority (the fine or major sanction, and the inspection results).
- GL000933 Article 6 annex: only the question "after discovering the personal data leak" appears; there is no separate time field.
