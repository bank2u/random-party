/* Sell at the top: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    sell: ['Sell at the top', 'ขายให้แพงสุด'],
    sellHow: [
      'One share each, one chance to sell. The highest price wins.',
      'มีหุ้นคนละตัว กดขายได้ครั้งเดียว ใครขายแพงสุดชนะ',
    ],
    do_bell: ['Open the market', 'เปิดตลาด'],
    bellSoon: ['The market opens soon', 'ตลาดกำลังจะเปิด'],
    priceNow: ['{0} baht', '{0} บาท'],
    marketEnd: ['Closed. The top was {0} baht', 'ตลาดปิด ราคาสูงสุด {0} บาท'],
    bestSales: ['Best sales', 'ขายได้แพงสุด'],
    noSales: ['Nobody has sold yet', 'ยังไม่มีใครขาย'],
    sellNow: ['Sell now', 'ขายเลย'],
    oneShare: ['You have one share', 'คุณมีหุ้น 1 ตัว'],
    sellOnce: ['You can sell only once', 'กดขายได้ครั้งเดียว'],
    soldAt: ['You sold at {0} baht', 'คุณขายที่ {0} บาท'],
    soldTop: ['You are among the best right now', 'ตอนนี้คุณยังติดกลุ่มแพงสุด'],
    soldLow: ['Others sold for more', 'มีคนขายได้แพงกว่า'],
    rankNow: ['Number {0} of {1} sold so far', 'ตอนนี้อันดับ {0} จาก {1} คนที่ขายแล้ว'],
    bestNow: ['{0} sold highest, at {1}. {2} sold', 'แพงสุดตอนนี้ {0} {1} ขายแล้ว {2} คน'],
    atPrice: ['at {0} baht', 'ที่ {0} บาท'],
    l_closed: ['Market closed. {0} sold at the bell', 'ตลาดปิด ขายให้ตอนปิด {0} คน'],
    q_bell: ['The market opens. Thumbs ready', 'ตลาดกำลังเปิด วางนิ้วรอได้เลย'],
    q_trade: ['Sell, or hold on?', 'ขายเลย หรือถือต่อ?'],
    q_trade_: ['Tease them. The price moves for 40 seconds', 'ช่วยยุได้เต็มที่ ราคาวิ่ง 40 วินาที'],
    q_closed: ['The market is closed!', 'ตลาดปิดแล้ว!'],
    c_sGoal: ['Sell your one share for the highest price you can', 'ขายหุ้นตัวเดียวของคุณให้ได้แพงที่สุด'],
    c_sMore: [
      'The market is open for 40 seconds. The {0} highest sales win. Not sold by the end? It sells at the closing price.',
      'ตลาดเปิด 40 วินาที {0} คนที่ขายแพงสุดได้ของ ถ้าไม่กดขาย ระบบขายให้ที่ราคาปิด',
    ],
    c_sBell: ['Get ready. The market is about to open', 'เตรียมตัว ตลาดกำลังจะเปิด'],
    c_sGo: ['Watch the price, and press sell once', 'ดูราคา แล้วกดขายหนึ่งครั้ง'],
    c_sGoMore: [
      'Sell now, or wait for a better price? Nobody knows where the top is.',
      'ขายเลย หรือรอราคาดีกว่านี้? ไม่มีใครรู้ว่าจุดสูงสุดอยู่ตรงไหน',
    ],
    c_sTop: ['You are in the top {0} for now', 'ตอนนี้คุณติด {0} อันดับแรก'],
    c_sTopMore: ['If someone sells for more, you may drop out.', 'ถ้ามีคนขายได้แพงกว่า คุณอาจหลุด'],
    c_sEnd: ['You sold at {0}. The last winning price was {1}.', 'คุณขายที่ {0} ผู้ชนะคนสุดท้ายขายที่ {1}'],
    c_sWon: ['A good sale!', 'ขายได้ราคาดี!'],
  });
})(globalThis);
