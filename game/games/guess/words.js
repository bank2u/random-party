/* Closest guess: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    guess: ['Closest guess', 'ทายให้ใกล้สุด'],
    guessHow: ['One question, one number. The closest guess wins.', 'หนึ่งคำถาม ตอบเป็นตัวเลข ใครใกล้สุดชนะ'],
    do_ask: ['Show the question', 'ขึ้นคำถาม'],
    do_roll: ['Reveal the answer', 'เฉลย'],
    sent: ['{0} of {1} have answered', 'ตอบแล้ว {0} จาก {1} คน'],
    yourGuess: ['Your number', 'ตัวเลขของคุณ'],
    send: ['Send', 'ส่งคำตอบ'],
    sentMe: ['Sent: {0}. You can still change it', 'ส่งแล้ว: {0} ยังแก้ได้'],
    sendIt: ['Send', 'ส่ง'],
    rub: ['Delete', 'ลบ'],
    counting: ['Counting up...', 'กำลังไล่ตัวเลข...'],
    theAnswer: ['The answer', 'คำตอบคือ'],
    closest: ['Closest', 'ใกล้สุด'],
    youGuessed: ['You guessed {0}', 'คุณทาย {0}'],
    closeNow: ['You are among the closest right now', 'ตอนนี้คุณอยู่กลุ่มใกล้สุด'],
    closeNot: ['Others are closer right now', 'ตอนนี้มีคนใกล้กว่า'],
    q_guess: ['{0}', '{0}'],
    q_guess_: ['Read the question aloud', 'อ่านคำถามให้ฟัง'],
    q_guess_locked: ['All answers are in', 'ทุกคำตอบเข้ามาแล้ว'],
    q_roll: ['Watch the number climb...', 'ดูตัวเลขวิ่ง...'],
    q_answer: ['The answer is {0} {1}!', 'คำตอบคือ {0} {1}!'],
    c_gGoal: ['Send the number you think is closest', 'ส่งตัวเลขที่คิดว่าใกล้ที่สุด'],
    c_gMore: [
      'The {0} closest guesses win. If two are equally close, the one sent first wins.',
      '{0} คนที่ใกล้สุดได้ของ ถ้าใกล้เท่ากัน คนส่งก่อนชนะ',
    ],
    c_gEnd: ['You guessed {0}. The answer is {1}.', 'คุณทาย {0} คำตอบคือ {1}'],
    c_gWon: ['Very close!', 'ใกล้มาก!'],
  });
})(globalThis);
