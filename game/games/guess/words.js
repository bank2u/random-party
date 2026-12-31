/* Closest guess: every word, [English, Thai]. A key may exist only once in the whole project. */
(function (root) {
  'use strict';
  root.Text.add({
    guess_name: ['Closest guess', 'ทายให้ใกล้สุด'],
    guess_how: ['One question, one number. The closest guess wins.', 'หนึ่งคำถาม ตอบเป็นตัวเลข ใครใกล้สุดชนะ'],
    guess_do_ask: ['Show the question', 'ขึ้นคำถาม'],
    guess_do_roll: ['Reveal the answer', 'เฉลย'],
    guess_all_answeredCount: ['{0} of {1} have answered', 'ตอบแล้ว {0} จาก {1} คน'],
    guess_all_numberField: ['Your number', 'ตัวเลขของคุณ'],
    guess_desk_send: ['Send', 'ส่งคำตอบ'],
    guess_phone_youSent: ['Sent: {0}. You can still change it', 'ส่งแล้ว: {0} ยังแก้ได้'],
    guess_phone_send: ['Send', 'ส่ง'],
    guess_phone_deleteDigit: ['Delete', 'ลบ'],
    guess_screen_countingUp: ['Counting up...', 'กำลังไล่ตัวเลข...'],
    guess_screen_theAnswer: ['The answer', 'คำตอบคือ'],
    guess_all_closestList: ['The closest guesses', 'คนที่ทายใกล้ที่สุด'],
    guess_all_offBy: ['off by {0}', 'ห่าง {0}'],
    guess_all_youGuessed: ['You guessed {0}', 'คุณทาย {0}'],
    guess_all_youAreClose: ['You are among the closest right now', 'ตอนนี้คุณอยู่กลุ่มใกล้สุด'],
    guess_all_othersAreCloser: ['Others are closer right now', 'ตอนนี้มีคนใกล้กว่า'],
    guess_say_guess: ['{0}', '{0}'],
    guess_tip_guess: ['Read the question aloud. No answer, no prize', 'อ่านคำถามให้ฟัง ใครไม่ส่งในเวลาหมดสิทธิ์'],
    guess_log_locked: ['Time is up. {0} did not answer', 'หมดเวลา สละสิทธิ์ {0} คน'],
    guess_say_locked: ['All answers are in', 'ทุกคำตอบเข้ามาแล้ว'],
    guess_say_roll: ['Watch the number climb...', 'ดูตัวเลขวิ่ง...'],
    guess_say_answer: ['The answer is {0} {1}!', 'คำตอบคือ {0} {1}!'],
    guess_coach_goal: ['Send the number you think is closest', 'ส่งตัวเลขที่คิดว่าใกล้ที่สุด'],
    guess_coach_goalMore: [
      'The {0} closest guesses win. If two are equally close, the one sent first wins.',
      '{0} คนที่ใกล้สุดได้ของ ถ้าใกล้เท่ากัน คนส่งก่อนชนะ',
    ],
    guess_coach_result: ['You guessed {0}. The answer is {1}.', 'คุณทาย {0} คำตอบคือ {1}'],
    guess_coach_won: ['Very close!', 'ใกล้มาก!'],
  });
})(globalThis);
