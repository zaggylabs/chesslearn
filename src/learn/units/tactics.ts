import type { Unit } from "../types";

export const tactics: Unit = {
  id: "tactics",
  title: "Tactics",
  icon: "⚔",
  blurb: "Short tricks that win material: forks, pins, skewers and discovered attacks.",
  lessons: [
    {
      id: "tactics-fork",
      title: "Forks",
      summary: "One piece attacks two things at once.",
      steps: [
        {
          type: "explain",
          fen: "r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1",
          marks: [
            { orig: "c7", dest: "a8", brush: "red" },
            { orig: "c7", dest: "e8", brush: "red" },
          ],
          text:
            "A **fork** is when one piece attacks **two** enemy pieces at the same time. Your opponent can only save one, so you win the other.\n\n" +
            "Knights are the best forkers, because their jump is hard to see coming. A knight on c7 would attack both the king and the rook.",
        },
        {
          type: "move",
          fen: "2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1",
          text: "Black has a rook against your knight. **Fork the king and the rook**, then collect your prize.",
          solution: ["d5e7", "g8f8", "e7c8"],
          hint: "Which square can your knight jump to that attacks both g8 and c8?",
          success: "Check first, then the rook. The king had to move, so the rook was lost.",
        },
        {
          type: "move",
          fen: "3q3k/6pp/8/6N1/8/8/5PPP/6K1 w - - 0 1",
          text: "**Find the knight fork** that wins Black's queen.",
          solution: ["g5f7", "h8g8", "f7d8"],
          hint: "A knight on f7 would attack h8 and d8.",
          success: "A fork with check, called a royal fork when it hits king and queen. Black had to save the king, so the queen fell.",
        },
        {
          type: "move",
          fen: "4k3/pp3ppp/3n1r2/8/4P3/8/PPP2PPP/2R3K1 w - - 0 1",
          text: "Pawns can fork too! **Win a piece with your pawn.**",
          solution: ["e4e5"],
          hint: "Push the pawn so it attacks both squares diagonally in front of it.",
          success: "The pawn hits the knight and the rook. Black can save only one, and either way you win material for a pawn.",
        },
        {
          type: "move",
          fen: "r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",
          text: "The queen can fork as well. **Attack the king and the rook together.**",
          solution: ["d1d5", "g8f8", "d5a8"],
          hint: "There's a square on the d column that sees both g8 and a8 diagonally.",
          success: "Check plus an attack on the undefended rook. Undefended pieces are the favourite targets of forks.",
        },
      ],
    },
    {
      id: "tactics-pin",
      title: "Pins",
      summary: "A piece that can't move without exposing something bigger.",
      steps: [
        {
          type: "explain",
          fen: "4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1",
          marks: [{ orig: "b5", dest: "e8", brush: "red" }],
          text:
            "A **pin** is when a piece can't move because it's standing in front of a more important piece.\n\n" +
            "Here the black knight is pinned to its king. If it moved, the bishop would be attacking the king, and that's against the rules. So the knight is **stuck**.",
        },
        {
          type: "move",
          fen: "4k3/pp3ppp/2n5/1B6/3P4/8/1P3PPP/4K3 w - - 0 1",
          text: "The knight is pinned and can't run away. **Attack it** and win it.",
          solution: ["d4d5", "e8d8", "d5c6"],
          hint: "Which of your pieces can attack the knight and isn't worth much?",
          success: "A pinned piece is a sitting duck. Attack it with something cheap, like a pawn.",
        },
        {
          type: "move",
          fen: "6k1/6pp/4q3/8/8/1P6/6PP/5BK1 w - - 0 1",
          text: "**Pin Black's queen to the king.** The queen can't escape.",
          solution: ["f1c4"],
          hint: "The queen and king are on the same diagonal. Put your bishop at the end of it, where a pawn protects it.",
          success: "The queen is pinned. Her best option is to take your bishop and lose herself to the b3 pawn: a 9-point queen for a 3-point bishop.",
        },
        {
          type: "move",
          fen: "4k3/pp3ppp/8/4q3/8/8/PP1B1KPP/R7 w - - 0 1",
          text: "Black's queen and king stand on the same column. **Pin the queen with your rook.**",
          solution: ["a1e1"],
          hint: "Put your rook on the e column, where your bishop protects it.",
          success: "Pinned! The queen can't leave the e column. Her best try is to take your rook, and then your bishop takes her: 9 points for 5.",
        },
      ],
    },
    {
      id: "tactics-skewer",
      title: "Skewers",
      summary: "Attack the big piece; win the one hiding behind it.",
      steps: [
        {
          type: "explain",
          fen: "4q3/8/2k5/8/B7/8/8/6K1 b - - 0 1",
          marks: [
            { orig: "a4", dest: "c6", brush: "red" },
            { orig: "c6", dest: "e8", brush: "red" },
          ],
          text:
            "A **skewer** is a pin turned around: you attack the **more valuable** piece first. It has to move, and then you capture the piece behind it.\n\n" +
            "Here the bishop checks the king. The king must step aside, and the bishop takes the queen.",
        },
        {
          type: "move",
          fen: "4q3/5ppp/2k5/8/8/8/5PPP/3B2K1 w - - 0 1",
          text: "**Skewer the king and queen** with your bishop.",
          solution: ["d1a4", "c6d6", "a4e8"],
          hint: "Line the bishop up on the diagonal that runs through c6 and e8.",
          success: "The king had to move out of check, and the queen behind it was lost.",
        },
        {
          type: "move",
          fen: "8/8/8/2k3r1/8/8/8/R6K w - - 0 1",
          text: "**Skewer the king and rook** with your own rook.",
          solution: ["a1a5", "c5d4", "a5g5"],
          hint: "The king and rook stand on the same row. Give check along that row.",
          success: "Check on the row, the king steps away, and the rook falls.",
        },
        {
          type: "move",
          fen: "q7/5ppp/2k5/8/8/8/5PPP/3Q2K1 w - - 0 1",
          text: "Black's queen is hiding behind her king. **Skewer them.**",
          solution: ["d1f3", "c6d6", "f3a8"],
          hint: "The queen and king share a long diagonal. Give check from further down it, far enough that the king can't take your queen.",
          success: "Queen won! In a skewer, the piece in front is always the more valuable one.",
        },
      ],
    },
    {
      id: "tactics-discovered",
      title: "Discovered attacks",
      summary: "Move one piece out of the way and unleash another.",
      steps: [
        {
          type: "explain",
          fen: "4k3/8/8/8/q3B3/8/8/4R1K1 w - - 0 1",
          marks: [
            { orig: "e1", dest: "e8", brush: "red" },
            { orig: "e4", dest: "c6", brush: "green" },
          ],
          text:
            "A **discovered attack** happens when you move a piece out of the way and **uncover** an attack by the piece behind it.\n\n" +
            "Here the bishop blocks the rook. When the bishop moves, the rook suddenly gives check, and the bishop is free to attack something else at the same time. That's two threats in one move.",
        },
        {
          type: "move",
          fen: "4k3/8/8/8/q3B3/8/8/4R1K1 w - - 0 1",
          text: "**Move the bishop to uncover check and attack the queen** at the same time.",
          solution: ["e4c6|e4c2"],
          hint: "The bishop must leave the e column and land on a diagonal that reaches a4.",
          success: "Black has to deal with the check, so next move you take the queen. Discovered checks are among the strongest tricks in chess.",
        },
        {
          type: "move",
          fen: "3q1k2/7p/8/8/3N4/8/5PPP/3R2K1 w - - 0 1",
          text: "Your rook is staring at Black's queen, but your knight is in the way. **Move the knight with check.**",
          solution: ["d4e6", "f8e7", "e6d8|d1d8"],
          hint: "Find a knight jump that gives check to the king on f8.",
          success: "The knight gave check, the rook's attack on the queen was uncovered, and Black couldn't handle both.",
        },
      ],
    },
    {
      id: "tactics-review",
      title: "Mixed practice",
      summary: "No labels this time. Find the trick yourself.",
      steps: [
        {
          type: "explain",
          text:
            "In a real game nobody tells you which trick is on the board. These puzzles mix everything you've learned.\n\n" +
            "A good routine: look at **checks** first, then **captures**, then moves that **attack** something. Look for loose (undefended) pieces and pieces lined up on the same line.",
        },
        {
          type: "move",
          fen: "q3k3/pp3ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1",
          text: "**White to move and win material.**",
          solution: ["d5c7", "e8d8", "c7a8"],
          hint: "Checks first. Which knight check also attacks something big?",
          success: "A knight fork of king and queen.",
        },
        {
          type: "move",
          fen: "6r1/ppp5/8/3k4/8/8/5PPP/3B2K1 w - - 0 1",
          text: "**White to move and win material.**",
          solution: ["d1b3", "d5e5", "b3g8"],
          hint: "The black king and rook are on the same diagonal.",
          success: "A skewer: check the king, then take the rook behind it.",
        },
        {
          type: "move",
          fen: "r1bqkb1r/pppp1ppp/2n5/4p3/2B1N3/5N2/PPPP1PPP/R1BQK2R b KQkq - 0 5",
          orientation: "black",
          text: "You're playing **Black** this time. **Win back your piece.**",
          solution: ["d7d5"],
          hint: "A pawn can attack two white pieces at once.",
          success: "A pawn fork of bishop and knight. This trick is a real opening line that strong players use.",
          even: true,
        },
      ],
    },
  ],
};
