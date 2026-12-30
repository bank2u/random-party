/* Sell at the top: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    sell_name: ['Sell at the top', 'ขายให้แพงสุด'],
    sell_how: [
      'One share each, one chance to sell. The highest price wins.',
      'มีหุ้นคนละตัว กดขายได้ครั้งเดียว ใครขายได้ราคาสูงสุดชนะ',
    ],
    sell_do_bell: ['Open the market', 'เปิดตลาด'],
    sell_all_startsAt: ['Starts at {0} baht', 'เริ่มที่ {0} บาท'],
    sell_all_opensSoon: ['The market opens soon', 'ตลาดกำลังจะเปิด'],
    sell_screen_price: ['{0} baht', '{0} บาท'],
    sell_all_closed: ['The market is closed', 'ตลาดปิดแล้ว'],
    sell_screen_bestSales: ['Highest sales', 'ขายได้ราคาสูงสุด'],
    sell_all_nobodySold: ['Nobody has sold yet', 'ยังไม่มีใครขาย'],
    sell_all_sellNow: ['Sell now', 'ขายเลย'],
    sell_phone_youHaveOneShare: ['You have one share', 'คุณมีหุ้น 1 ตัว'],
    sell_phone_onlyOnce: ['You can sell only once', 'กดขายได้ครั้งเดียว'],
    sell_all_youSoldAt: ['You sold at {0} baht', 'คุณขายที่ {0} บาท'],
    sell_phone_youAreAmongBest: ['You are among the highest right now', 'ตอนนี้คุณยังติดกลุ่มราคาสูงสุด'],
    sell_all_othersSoldHigher: ['Others sold at a higher price', 'มีคนขายได้ราคาสูงกว่า'],
    sell_all_hiddenDigitsDecide: ['So close! The hidden digits decide', 'เฉียดมาก! ลุ้นเลขที่ซ่อนอยู่'],
    sell_phone_topPrices: ['Top {0} prices. {1} sold', 'ราคาสูงสุด {0} อันดับ ขายแล้ว {1} คน'],
    sell_phone_namesComing: ['Whose are they? From last place up', 'ของใครบ้าง? เฉลยจากอันดับท้ายขึ้นไป'],
    sell_phone_theseSoldHighest: ['These sold at the highest prices', 'คนที่ขายได้ราคาสูงสุด'],
    sell_phone_yourNameSoon: ['Your name is coming up...', 'ชื่อคุณกำลังจะขึ้น...'],
    sell_phone_buttonPrice: ['at {0} baht', 'ที่ {0} บาท'],
    sell_log_closed: ['Market closed. {0} sold at the bell', 'ตลาดปิด ขายให้ตอนปิด {0} คน'],
    sell_say_bell: ['The market opens. Thumbs ready', 'ตลาดกำลังเปิด วางนิ้วรอได้เลย'],
    sell_say_trade: ['Sell, or hold on?', 'ขายเลย หรือถือต่อ?'],
    sell_tip_trade: ['Tease them. The price moves for 40 seconds', 'ช่วยยุได้เต็มที่ ราคาวิ่ง 40 วินาที'],
    sell_say_closed: ['The market is closed!', 'ตลาดปิดแล้ว!'],
    sell_tip_closed: ['Names come up by themselves, last place first', 'ชื่อจะขึ้นเองทีละคน จากอันดับท้ายไปอันดับ 1'],
    sell_coach_goal: ['Sell your one share for the highest price you can', 'ขายหุ้นตัวเดียวของคุณให้ได้ราคาสูงที่สุด'],
    sell_coach_goalMore: [
      'The market is open for 40 seconds. The {0} highest sales win. Not sold by the end? It sells at the closing price.',
      'ตลาดเปิด 40 วินาที {0} คนที่ขายได้ราคาสูงสุดได้ของ ถ้าไม่กดขาย ระบบขายให้ที่ราคาปิด',
    ],
    sell_coach_getReady: ['Get ready. The market is about to open', 'เตรียมตัว ตลาดกำลังจะเปิด'],
    sell_coach_sellOnce: ['Watch the price, and press sell once', 'ดูราคา แล้วกดขายหนึ่งครั้ง'],
    sell_coach_sellOnceMore: [
      'Sell now, or wait for a better price? Nobody knows where the top is.',
      'ขายเลย หรือรอราคาดีกว่านี้? ไม่มีใครรู้ว่าจุดสูงสุดอยู่ตรงไหน',
    ],
    sell_coach_amongBest: ['You are in the top {0} for now', 'ตอนนี้คุณติด {0} อันดับแรก'],
    sell_coach_amongBestMore: [
      'If someone sells at a higher price, you may drop out.',
      'ถ้ามีคนขายได้ราคาสูงกว่า คุณอาจหลุด',
    ],
    sell_coach_namesComing: [
      'Closed. Now the names, from last place up',
      'ตลาดปิดแล้ว กำลังเฉลยชื่อจากอันดับท้ายขึ้นไป',
    ],
    sell_coach_result: ['You sold at {0}. The winners sold at {1}.', 'คุณขายที่ {0} ผู้ชนะขายที่ราคา {1}'],
    sell_coach_won: ['A good sale!', 'ขายได้ราคาดี!'],
  });
})(globalThis);
