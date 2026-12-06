# 審查包 v2.18（第十八輪審查後修正）：金融業資安事件通報草稿產生器（看這裡）

驗收標準（產品負責人訂定，v2.16 起以此為準）：
A. 合法輸入全組合下，簽呈與電話稿不得錯、不得矛盾、不得漏項。
B. 操作：產出後編輯、切換語言、複製下載，不得取得過期內容。
C. 測試只需能抓到 A、B 兩類真錯誤，以整段逐字比對（oracle 組出完整預期文字）為主，不再逐一補人造變異寫法。
通過條件：審查者連續一輪找不到 A、B 的問題。


這個分支只放審查用材料，不影響 main 與線上頁面。內容只有程式、法條原文與測試案例。

- index.html：待審的程式（單檔離線網頁，本機瀏覽器直接開即可試）
- LAW_SOURCES.md：各行業時限的法條原文與出處（保險業、銀行業、證券期貨業已讀到的部分，以及未驗證處）
- acceptance-cases.md：測試案例與預期值
- REVIEW_INSTRUCTIONS_A.md：審查者 A 的指示
- REVIEW_INSTRUCTIONS_B.md：審查者 B 的指示
- test-harness.js：node 自動測試，載入頁面自己的程式碼對照手算結果
- mutation-results.txt：變異測試逐項輸出（190 個變異，每隻完整跑完全部檢查、不抽樣、不在第一個斷言停止，方法見 acceptance-cases.md）
- dom-test-mk.py、dom-test-run.sh：用 headless Chrome 跑真實頁面的測試腳本

可直接複製的指令（變異預設每 4 隻印一次進度，單隻上限 300 秒；下列每批 12 隻，單批可在一般環境跑完）：

    node test-harness.js index.html                              # 全部 635 項檢查
    TZ=UTC node test-harness.js index.html                       # 用 UTC 時區重跑
    TZ=America/Los_Angeles node test-harness.js index.html       # 用洛杉磯時區重跑
    TZ=Pacific/Auckland node test-harness.js index.html          # 用奧克蘭時區重跑
    MUT_FROM=1 MUT_TO=12 node test-harness.js index.html --mutate
    MUT_FROM=13 MUT_TO=24 node test-harness.js index.html --mutate
    MUT_FROM=25 MUT_TO=36 node test-harness.js index.html --mutate
    MUT_FROM=37 MUT_TO=48 node test-harness.js index.html --mutate
    MUT_FROM=49 MUT_TO=60 node test-harness.js index.html --mutate
    MUT_FROM=61 MUT_TO=72 node test-harness.js index.html --mutate
    MUT_FROM=73 MUT_TO=84 node test-harness.js index.html --mutate
    MUT_FROM=85 MUT_TO=96 node test-harness.js index.html --mutate
    MUT_FROM=97 MUT_TO=108 node test-harness.js index.html --mutate
    MUT_FROM=109 MUT_TO=120 node test-harness.js index.html --mutate
    MUT_FROM=121 MUT_TO=132 node test-harness.js index.html --mutate
    MUT_FROM=133 MUT_TO=144 node test-harness.js index.html --mutate
    MUT_FROM=145 MUT_TO=156 node test-harness.js index.html --mutate
    MUT_FROM=157 MUT_TO=168 node test-harness.js index.html --mutate
    MUT_FROM=169 MUT_TO=180 node test-harness.js index.html --mutate
    MUT_FROM=181 MUT_TO=190 node test-harness.js index.html --mutate

範圍不合法（小於 1、大於 190、起點大於終點、非整數）會印出 INVALID RANGE 並以非 0 結束，不會跑任何變異；總結行分開列出選定、已植入、未植入、實跑、擊殺、crash、倖存的數量；有任何未植入、實跑數不等於已植入數、或擊殺數不等於實跑數，一律以非 0 結束。

跑不動可再調：MUT_TIMEOUT（單隻秒數上限，預設 300）、MUT_PAR（同時跑幾隻，預設 1）、MUT_CHUNK（幾隻印一次進度，預設 4）、MUT_FROM／MUT_TO（起訖編號）。

審查回覆只需列出問題、位置與依據。這個分支審完後會刪除。

狀態：參考範本，不是法律意見。
