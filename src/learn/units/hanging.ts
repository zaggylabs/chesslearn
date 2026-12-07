import type { Unit } from "../types";

export const hanging: Unit = {
  id: "hanging",
  title: "Don't hang pieces",
  icon: "🛡",
  blurb: "The habit that wins the most games: check what's attacked before every move.",
  lessons: [
    {
      id: "hanging-free",
      title: "Free pieces",
      summary: "Spot pieces with no defender and grab them.",
      steps: [
        {
          type: "explain",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          marks: [
            { orig: "f3", dest: "e5", brush: "red" },
            { orig: "c6", dest: "e5", brush: "green" },
          ],
          text:
            "A piece is **attacked** when an enemy piece could capture it. It's **defended** when one of its own pieces could capture back.\n\n" +
            "Here White's knight attacks the e5 pawn (red), but Black's knight defends it (green). If White takes, Black takes back.",
        },
        {
          type: "explain",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          text:
            "A piece that is attacked and **not defended** is **hanging**. It can be taken for free.\n\n" +
            "Most beginner games aren't decided by clever plans. They're decided by who leaves pieces hanging. So the first skill is simple: **see free pieces and take them**.",
        },
        {
          type: "move",
          fen: "rnb1kbnr/pppp1ppp/8/4p1q1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          text: "Black left something hanging. **Find it and take it.**",
          solution: ["f3g5"],
          hint: "Look at every square your knight can jump to.",
          success: "You won the queen for nothing. Black's queen walked right into your knight's reach.",
          wrong: { f3e5: "That pawn is defended by the queen on g5, and there's a much bigger prize for your knight." },
        },
        {
          type: "move",
          fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/N3P3/8/PPPP1PPP/R1BQKBNR w KQkq - 0 4",
          text: "Another free piece. **Take it.**",
          solution: ["a4c5"],
          hint: "Your knight on the edge is looking at a black bishop.",
          success: "The bishop on c5 had no defender. Free piece!",
        },
        {
          type: "move",
          fen: "rnbqkbnr/p1pp1ppp/8/1p2p3/8/6P1/PPPPPPBP/RNBQK1NR w KQkq - 0 3",
          text: "This one is sneaky. Look along the long diagonal. **Win something.**",
          solution: ["g2a8"],
          hint: "Your bishop on g2 sees all the way to the far corner.",
          success: "The rook in the corner was hanging. Long diagonals are easy to miss, so always look down them.",
        },
      ],
    },
    {
      id: "hanging-defended",
      title: "Is it safe to take?",
      summary: "Count attackers and defenders before you capture.",
      steps: [
        {
          type: "explain",
          fen: "4k3/8/4p3/3p4/8/8/8/3QK3 w - - 0 1",
          marks: [
            { orig: "d1", dest: "d5", brush: "red" },
            { orig: "e6", dest: "d5", brush: "red" },
          ],
          text:
            "Before you capture, ask: **can they take back?**\n\n" +
            "Here the queen could take the d5 pawn, but the e6 pawn would capture the queen. You'd win 1 point and lose 9.",
        },
        {
          type: "explain",
          text:
            "The rule of thumb:\n\n" +
            "**Taking a defended piece is fine only if your piece is worth the same or less.** A pawn taking a defended knight is great (1 for 3). A queen taking a defended pawn is a disaster (9 for 1).\n\n" +
            "If the piece isn't defended at all, any piece can take it.",
        },
        {
          type: "move",
          fen: "4k3/pp3ppp/4p3/1b1p4/8/2N5/PPP2PPP/3QK3 w - - 0 1",
          text: "You have three possible captures. Only one of them is safe. **Find it.**",
          solution: ["c3b5"],
          hint: "The d5 pawn is defended by the pawn on e6. Is anything else defended?",
          success: "The bishop had no defender. The other two captures would have lost your knight or your queen to the e6 pawn.",
          wrong: {
            d1d5: "Your queen (9) takes a pawn (1), but the e6 pawn takes your queen back.",
            c3d5: "Your knight (3) takes a pawn (1), but the e6 pawn takes back. That's 2 points lost.",
          },
        },
        {
          type: "move",
          fen: "r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5",
          text: "Black's knight jumped to e4. **Capture it.**",
          solution: ["d3e4"],
          hint: "A pawn captures diagonally forward.",
          success: "Pawn takes knight: 1 point for 3. Even if the knight had been defended, that trade would be good for you.",
        },
        {
          type: "quiz",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 2 3",
          marks: [{ orig: "f3", dest: "f7", brush: "yellow" }],
          text: "White wants to play **queen takes f7**. It's check! Is it a good idea?",
          options: [
            { label: "Yes, it gives check", why: "Check doesn't make a move safe. The black king is right next to f7 and takes your queen." },
            { label: "No, the king takes the queen", correct: true, why: "Right. The king defends f7. You'd win a pawn (1) and lose your queen (9)." },
          ],
        },
      ],
    },
    {
      id: "hanging-save",
      title: "Saving an attacked piece",
      summary: "Move it, defend it, or capture the attacker.",
      steps: [
        {
          type: "explain",
          text:
            "When one of your pieces is attacked, you have three main ways to save it:\n\n" +
            "**1. Move it** to a safe square. **2. Defend it** with another piece. **3. Capture the attacker.**\n\n" +
            "Moving away is the most common, but check the new square: if it's attacked there too, you haven't saved anything.",
        },
        {
          type: "move",
          fen: "rnbqkbnr/1ppp1ppp/p7/4p3/3N4/8/PPPPPPPP/RNBQKB1R w KQkq - 0 3",
          lastMove: ["e7", "e5"],
          text: "Black's pawn just moved to e5 and attacks your knight. **Move the knight to a safe square.**",
          solution: ["d4b3|d4f3|d4f5"],
          hint: "Check each square the knight can reach. Can a black pawn or piece capture it there?",
          success: "Safe! The knight escaped to a square no black piece attacks.",
          even: true,
          wrong: {
            d4b5: "The a6 pawn can capture on b5.",
            d4c6: "Both the b7 and d7 pawns can capture on c6.",
            d4e6: "The d7 and f7 pawns can capture on e6.",
          },
        },
        {
          type: "move",
          fen: "rnbqkb1r/pppp1pp1/5n1p/4p1B1/4P3/8/PPPP1PPP/RN1QKBNR w KQkq - 0 4",
          lastMove: ["h7", "h6"],
          text: "Black's pawn attacks your bishop on g5. **Save the bishop** without giving anything away.",
          solution: ["g5f6|g5h4|g5e3"],
          hint: "Two squares are traps: on f4 the e5 pawn takes, and on h6 the g7 pawn takes back. Trading the bishop for the knight on f6 is fine too.",
          success: "Good. Your bishop is safe, and you didn't hand Black a free piece.",
          even: true,
          wrong: {
            g5f4: "The e5 pawn captures on f4.",
            g5h6: "You take a pawn (1), but the g7 pawn takes your bishop (3).",
          },
        },
        {
          type: "move",
          fen: "rnbqkb1r/pppp1ppp/8/4p3/4P3/4n3/PPPP1PPP/RNBQKBNR w KQkq - 0 4",
          text: "Black's knight attacks your queen. The best answer here is the third way: **capture the attacker.**",
          solution: ["d2e3|f2e3"],
          hint: "Two of your pawns can capture that knight.",
          success: "Threat gone, and you're a whole knight up. Always check if you can simply capture the attacking piece.",
          even: true,
        },
      ],
    },
    {
      id: "hanging-check",
      title: "The blunder check",
      summary: "Three questions to ask before every single move.",
      steps: [
        {
          type: "explain",
          text:
            "Strong players run a quick **blunder check** before every move. Make it your habit:\n\n" +
            "**1. What did their last move attack?** Look at the piece that just moved and everything it now sees.\n\n" +
            "**2. Is any of my pieces hanging?** Attacked and not defended, or attacked by something worth less.\n\n" +
            "**3. Is my move safe?** Can the piece I'm moving be captured on its new square? Did I leave something undefended?",
        },
        {
          type: "move",
          fen: "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
          lastMove: ["a7", "a6"],
          text: "Black just played the pawn to a6. **Question 1: what does it attack?** Then make a good move.",
          solution: ["b5a4|b5c6|b5c4|b5d3|b5e2|b5f1"],
          hint: "The a6 pawn attacks the square diagonally in front of it. Your bishop is there.",
          success: "You noticed the attack and saved the bishop (or traded it for the knight, which is also fine). That's question 1 working.",
          even: true,
          wrong: { e1g1: "Castling is a nice move, but the a6 pawn now takes your bishop for free." },
        },
        {
          type: "quiz",
          fen: "r1bqkb1r/pppp1ppp/2n1pn2/8/3P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 0 4",
          marks: [{ orig: "c3", dest: "d5", brush: "yellow" }],
          text: "**Question 3.** You want to jump your knight to d5. Is d5 a safe square?",
          options: [
            { label: "Yes, nothing attacks d5", why: "Look again at the black pawn on e6. Pawns capture diagonally forward, and e6 points straight at d5." },
            { label: "No, the e6 pawn takes it", correct: true, why: "Right. The pawn on e6 attacks d5, and the knight on f6 does too." },
          ],
        },
        {
          type: "move",
          fen: "r1b1kbnr/pppp1ppp/2n5/4p3/3PP2q/5N2/PPP2PPP/RNBQKB1R w KQkq - 1 4",
          lastMove: ["d8", "h4"],
          text: "Black's queen just jumped to h4. **What is she attacking?** Find the best answer.",
          solution: ["f3h4"],
          hint: "Look at the knight on f3 and every square it can jump to.",
          success: "The queen came out too early and landed on a square your knight attacks. Question 1 also finds gifts like this!",
        },
      ],
    },
  ],
};
