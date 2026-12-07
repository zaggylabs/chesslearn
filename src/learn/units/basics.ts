import type { Unit } from "../types";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";

export const basics: Unit = {
  id: "basics",
  title: "The basics",
  icon: "♙",
  blurb: "How the pieces move, what they are worth, and how you win a game.",
  lessons: [
    {
      id: "basics-board",
      title: "The board and the goal",
      summary: "Where everything goes, square names, and how you win.",
      steps: [
        {
          type: "explain",
          fen: START,
          text:
            "Chess is a game for two players, **White** and **Black**. Each player starts with 16 pieces.\n\n" +
            "**White always moves first.** Then you take turns, one move each. You can't skip a turn, and you can't move twice.",
        },
        {
          type: "explain",
          fen: EMPTY,
          marks: [{ orig: "e4", brush: "green" }],
          text:
            "Every square has a name. The columns are letters, **a to h**, from left to right. The rows are numbers, **1 to 8**, starting from White's side.\n\n" +
            "So the green square is **e4**: column e, row 4. Look at the small letters and numbers on the edge of the board to read any square.",
        },
        {
          type: "quiz",
          fen: EMPTY,
          marks: [{ orig: "c6", brush: "blue" }],
          text: "What is the name of the blue square?",
          options: [
            { label: "c3", why: "Close: the column is c, but count the rows again from the bottom." },
            { label: "c6", correct: true, why: "Right: column c, row 6." },
            { label: "f3", why: "Not quite. Read the letter along the bottom edge first, then the number on the side." },
          ],
        },
        {
          type: "explain",
          fen: START,
          marks: [
            { orig: "d1", brush: "yellow" },
            { orig: "e1", brush: "green" },
          ],
          text:
            "This is how every game starts. On the back row, from the corners in: **rooks**, **knights**, **bishops**, and in the middle the **queen** (yellow) and the **king** (green).\n\n" +
            "The front row is all **pawns**. A trick to set up the board: the queen starts on her own colour, so the white queen goes on a light square.",
        },
        {
          type: "quiz",
          fen: START,
          marks: [{ orig: "e8", brush: "blue" }],
          text: "Which piece is on the blue square?",
          options: [
            { label: "The king", correct: true, why: "Yes. Both kings start on the e column, facing each other." },
            { label: "The queen", why: "The black queen is next to it, on d8 (a dark square, her own colour)." },
            { label: "A bishop", why: "The bishops start one square further out, on c8 and f8." },
          ],
        },
        {
          type: "explain",
          fen: "R5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
          marks: [{ orig: "a8", dest: "g8", brush: "red" }],
          text:
            "**How you win:** trap the enemy king. When the king is attacked and has no way to escape, that's **checkmate**, and the game is over.\n\n" +
            "Here the white rook attacks Black's king, and Black's own pawns block every escape square. Checkmate! The king is never actually captured.\n\n" +
            "Next you'll learn how each piece moves, one at a time.",
        },
      ],
    },
    {
      id: "basics-rook",
      title: "The rook",
      summary: "Straight lines, as far as it likes.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/3R4/8/8/8 w - - 0 1",
          marks: [
            { orig: "d4", dest: "d8", brush: "green" },
            { orig: "d4", dest: "d1", brush: "green" },
            { orig: "d4", dest: "a4", brush: "green" },
            { orig: "d4", dest: "h4", brush: "green" },
          ],
          text:
            "The **rook** moves in a straight line: up, down, left or right, as many squares as it likes.\n\n" +
            "It **captures** by moving onto an enemy piece's square. The captured piece leaves the board.",
        },
        {
          type: "collect",
          fen: "8/8/8/p7/8/8/8/R7 w - - 0 1",
          text: "Your turn. **Capture the black pawn** with your rook. Drag the rook, or click it and then click where it should go.",
          hint: "The pawn is straight up the a column from your rook.",
          success: "Captured! Rooks are strong on open lines like that one.",
        },
        {
          type: "collect",
          fen: "8/1p4p1/8/8/8/1R4p1/8/8 w - - 0 1",
          text: "Now **capture all three pawns**. Only your pieces move in these drills, so plan a route.",
          hint: "Start with the pawn on g3 (same row as your rook), then go up.",
          success: "All three gone. You're thinking in straight lines already.",
        },
        {
          type: "collect",
          fen: "8/8/8/8/R2p2p1/8/8/8 w - - 0 1",
          text: "A rook **can't jump over pieces**. Capture both pawns.",
          hint: "The pawn on d4 is in the way of the one on g4. Take the nearest one first.",
          success: "Right: first clear the way, then keep going.",
        },
      ],
    },
    {
      id: "basics-bishop",
      title: "The bishop",
      summary: "Diagonals, and why it stays on one colour.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/3B4/8/8/8 w - - 0 1",
          marks: [
            { orig: "d4", dest: "a7", brush: "green" },
            { orig: "d4", dest: "h8", brush: "green" },
            { orig: "d4", dest: "a1", brush: "green" },
            { orig: "d4", dest: "g1", brush: "green" },
          ],
          text:
            "The **bishop** moves diagonally, as many squares as it likes. Like the rook, it can't jump over pieces.\n\n" +
            "Because it only moves diagonally, a bishop **stays on the same colour** all game. That's why each side has one light-squared and one dark-squared bishop.",
        },
        {
          type: "collect",
          fen: "8/8/8/8/5p2/8/8/2B5 w - - 0 1",
          text: "**Capture the pawn** with your bishop.",
          hint: "Follow the diagonal from c1 up and to the right.",
          success: "Nice diagonal!",
        },
        {
          type: "collect",
          fen: "3n4/8/8/6p1/8/4p3/8/2B5 w - - 0 1",
          text: "**Capture all the black pieces.** The order matters.",
          hint: "Take e3 first, then g5, then the knight on d8.",
          success: "Zig-zag done. Bishops love long, open diagonals.",
        },
        {
          type: "quiz",
          fen: "8/8/8/8/8/8/8/2B5 w - - 0 1",
          marks: [{ orig: "e4", brush: "blue" }],
          text: "This bishop starts on c1, a dark square. Can it ever reach the light square e4?",
          options: [
            { label: "Yes, in two moves", why: "Every diagonal step lands on the same colour, so a dark-squared bishop never reaches a light square." },
            { label: "No, never", correct: true, why: "Right. A bishop stays on its colour forever." },
          ],
        },
      ],
    },
    {
      id: "basics-queen",
      title: "The queen",
      summary: "The strongest piece: a rook and a bishop in one.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/3Q4/8/8/8 w - - 0 1",
          marks: [
            { orig: "d4", dest: "d8", brush: "green" },
            { orig: "d4", dest: "d1", brush: "green" },
            { orig: "d4", dest: "a4", brush: "green" },
            { orig: "d4", dest: "h4", brush: "green" },
            { orig: "d4", dest: "a7", brush: "green" },
            { orig: "d4", dest: "h8", brush: "green" },
            { orig: "d4", dest: "a1", brush: "green" },
            { orig: "d4", dest: "g1", brush: "green" },
          ],
          text:
            "The **queen** moves like a rook **and** a bishop: straight or diagonally, as far as she likes.\n\n" +
            "She's your most powerful piece, so look after her. Losing the queen usually loses the game.",
        },
        {
          type: "collect",
          fen: "8/8/3p4/8/8/p6p/8/3Q4 w - - 0 1",
          text: "**Capture all three pawns** with your queen.",
          hint: "Go straight up to d6 first. From there, a diagonal leads to a3, and a straight line from a3 leads to h3.",
          success: "Straight, diagonal, straight. That's the queen's power.",
        },
      ],
    },
    {
      id: "basics-king",
      title: "The king and castling",
      summary: "One step at a time, and a special move to stay safe.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/3K4/8/8/8 w - - 0 1",
          marks: [
            { orig: "d4", dest: "d5", brush: "green" },
            { orig: "d4", dest: "e5", brush: "green" },
            { orig: "d4", dest: "e4", brush: "green" },
            { orig: "d4", dest: "e3", brush: "green" },
            { orig: "d4", dest: "d3", brush: "green" },
            { orig: "d4", dest: "c3", brush: "green" },
            { orig: "d4", dest: "c4", brush: "green" },
            { orig: "d4", dest: "c5", brush: "green" },
          ],
          text:
            "The **king** moves one square in any direction.\n\n" +
            "It's the most important piece: if your king is checkmated, you lose. So the king is **never allowed to move onto a square that an enemy piece attacks**.",
        },
        {
          type: "collect",
          fen: "8/8/8/8/8/3p4/2p5/4K3 w - - 0 1",
          text:
            "**Capture both pawns** with your king.\n\n" +
            "Careful: pawns attack one square diagonally forward (for Black, that's downward). Your king can't step onto an attacked square.",
          hint: "The pawn on c2 is protected by the pawn on d3. Take d3 first, then c2 is free.",
          success: "You took the protector first. Remember that idea: it comes back all the time.",
        },
        {
          type: "explain",
          fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
          marks: [
            { orig: "e1", dest: "g1", brush: "green" },
            { orig: "h1", dest: "f1", brush: "blue" },
          ],
          text:
            "Once per game you can **castle**. The king moves **two squares** toward a rook, and that rook jumps to the square on the king's other side.\n\n" +
            "Castling tucks your king into the corner, safe behind its pawns, and brings the rook toward the middle.\n\n" +
            "You can castle only if the king and that rook haven't moved yet, the squares between them are empty, and the king isn't in check or passing over an attacked square.",
        },
        {
          type: "move",
          fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
          text: "Your knight and bishop are out, so the way is clear. **Castle on the short side**: drag your king two squares to the right.",
          solution: ["e1g1"],
          hint: "Move the king from e1 to g1. The rook comes along by itself.",
          success: "Castled! Your king is safe and your rook is ready to join the game. Try to castle early in your games.",
          engineCheck: false,
        },
      ],
    },
    {
      id: "basics-knight",
      title: "The knight",
      summary: "The L-shaped jump, and the only piece that hops over others.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/3N4/8/8/8 w - - 0 1",
          marks: [
            { orig: "d4", dest: "e6", brush: "green" },
            { orig: "d4", dest: "f5", brush: "green" },
            { orig: "d4", dest: "f3", brush: "green" },
            { orig: "d4", dest: "e2", brush: "green" },
            { orig: "d4", dest: "c2", brush: "green" },
            { orig: "d4", dest: "b3", brush: "green" },
            { orig: "d4", dest: "b5", brush: "green" },
            { orig: "d4", dest: "c6", brush: "green" },
          ],
          text:
            "The **knight** moves in an **L**: two squares in one direction, then one square to the side.\n\n" +
            "It's the only piece that can **jump over** other pieces. It always lands on a square of the other colour.",
        },
        {
          type: "collect",
          fen: "8/8/8/8/8/2p5/8/1N6 w - - 0 1",
          text: "**Capture the pawn** with your knight.",
          hint: "Two up and one to the right.",
          success: "That's the L!",
        },
        {
          type: "collect",
          fen: "3b4/8/4p3/2p5/8/1p6/8/N7 w - - 0 1",
          text: "**Capture all the black pieces.** Each one is a knight's jump from the last.",
          hint: "a1 to b3, then c5, then e6, then d8.",
          success: "Four jumps in a row. Knights take practice, and you just got some.",
        },
        {
          type: "explain",
          fen: START,
          marks: [
            { orig: "g1", dest: "f3", brush: "green" },
            { orig: "b1", dest: "c3", brush: "green" },
          ],
          text: "Because knights jump, they can come out on the very first move, right over the pawns. Moving them toward the middle is a great way to start a game.",
        },
      ],
    },
    {
      id: "basics-pawn",
      title: "The pawn",
      summary: "Forward only, captures diagonally, and becomes a queen.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/2p1n3/3P4/8/4P3/8 w - - 0 1",
          marks: [
            { orig: "e2", dest: "e4", brush: "green" },
            { orig: "d4", dest: "c5", brush: "red" },
            { orig: "d4", dest: "e5", brush: "red" },
          ],
          text:
            "**Pawns** move straight forward one square. On its very first move, a pawn may move **two** squares instead (green arrow). Pawns never move backward.\n\n" +
            "Pawns **capture differently**: one square diagonally forward (red arrows). The pawn on d4 could take the pawn on c5 or the knight on e5.",
        },
        {
          type: "move",
          fen: "4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1",
          text: "**Capture the knight with your pawn.**",
          solution: ["e4d5"],
          hint: "Pawns capture diagonally forward. The knight is up and to the left of your pawn.",
          success: "A pawn (worth 1) for a knight (worth 3). Great trade, more on values soon.",
          engineCheck: false,
        },
        {
          type: "quiz",
          fen: "8/8/8/4p3/4P3/8/8/8 w - - 0 1",
          text: "Can the white pawn on e4 move forward?",
          options: [
            { label: "Yes, it captures the pawn in front", why: "Pawns can't capture straight ahead, only diagonally." },
            { label: "No, it's blocked", correct: true, why: "Right. A pawn can't move onto or capture the square straight in front of it, so these two pawns are stuck." },
          ],
        },
        {
          type: "explain",
          fen: "8/4P3/8/8/8/8/8/8 w - - 0 1",
          marks: [{ orig: "e7", dest: "e8", brush: "green" }],
          text: "When a pawn reaches the far end of the board, it **promotes**: it turns into a queen, rook, bishop or knight. Almost always you pick a queen.",
        },
        {
          type: "move",
          fen: "4k3/1P6/8/8/8/8/8/4K3 w - - 0 1",
          text: "**Promote your pawn.** (Pick the queen when the choices pop up.)",
          solution: ["b7b8q"],
          hint: "Push the pawn one more square, to b8.",
          success: "A brand new queen, and it even gives check to the black king.",
          engineCheck: false,
        },
      ],
    },
    {
      id: "basics-values",
      title: "What the pieces are worth",
      summary: "Points that tell you if a trade is good or bad.",
      steps: [
        {
          type: "explain",
          fen: "8/8/8/8/8/8/PNBRQK2/8 w - - 0 1",
          text:
            "Pieces have a rough value in **points**:\n\n" +
            "**Pawn 1 · Knight 3 · Bishop 3 · Rook 5 · Queen 9.** The king can't be traded, so it has no number.\n\n" +
            "Use these points whenever pieces get captured. Giving a knight (3) to win a rook (5) gains you 2 points. Giving a queen (9) for a rook (5) loses you 4.",
        },
        {
          type: "quiz",
          text: "Your rook can capture a knight, but then the knight's friend captures your rook. Is that a good deal?",
          options: [
            { label: "Yes, I took a piece", why: "You took a knight (3) but lost a rook (5). That's 2 points down." },
            { label: "No, I lose 2 points", correct: true, why: "Right: rook 5, knight 3. Always count what you give, not just what you get." },
          ],
        },
        {
          type: "quiz",
          text: "Which is worth more: **two rooks**, or **one queen**?",
          options: [
            { label: "Two rooks", correct: true, why: "Two rooks are 5 + 5 = 10 points, a little more than a queen's 9." },
            { label: "One queen", why: "The queen is the strongest single piece, but two rooks add up to 10, one more than her 9." },
          ],
        },
        {
          type: "move",
          fen: "7k/3r1p2/8/4N3/8/8/PP6/4K3 w - - 0 1",
          text: "Your knight can capture two different black pieces. **Take the one worth more.**",
          solution: ["e5d7"],
          hint: "One is a pawn (1). The other is a rook (5).",
          success: "Five points in the bag. Before you capture, always check which piece is worth more.",
          wrong: { e5f7: "That takes a pawn and gives check, but the rook (5) was free and worth far more than the pawn (1)." },
        },
      ],
    },
    {
      id: "basics-check",
      title: "Check and checkmate",
      summary: "Attacking the king, escaping, and finishing the game.",
      steps: [
        {
          type: "explain",
          fen: "4k3/8/8/8/8/8/8/4R1K1 b - - 0 1",
          marks: [{ orig: "e1", dest: "e8", brush: "red" }],
          text:
            "When a piece attacks the king, the king is **in check**. The player in check must get out of it **right away**. There are three ways:\n\n" +
            "**1. Move** the king to a safe square. **2. Block** the attack by putting a piece in between. **3. Capture** the attacking piece.",
        },
        {
          type: "move",
          fen: "6k1/8/8/8/8/8/6r1/6K1 w - - 0 1",
          text: "The black rook gives check, and nothing protects it. **Get out of check by capturing it.**",
          solution: ["g1g2"],
          hint: "Your king can capture too. The rook is right next to it.",
          success: "The king took the rook. Kings can capture any piece next to them, as long as it isn't protected.",
          engineCheck: false,
          wrong: {
            g1f1: "That escapes the check, but the rook was free to take!",
            g1h1: "That escapes the check, but the rook was free to take!",
          },
        },
        {
          type: "move",
          fen: "4r1k1/8/8/8/8/8/3P1P2/3QKB2 w - - 0 1",
          text: "Your king is in check and has nowhere to go. **Block the check.**",
          solution: ["f1e2|d1e2"],
          hint: "Put a piece on the e column between the rook and your king.",
          success: "Blocked. The bishop shields the king, and the queen guards it.",
          engineCheck: false,
        },
        {
          type: "explain",
          fen: "R5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
          marks: [{ orig: "a8", dest: "g8", brush: "red" }],
          text:
            "**Checkmate** is a check with no way out: the king can't move to a safe square, nothing can block, and nothing can capture the attacker. That ends the game.\n\n" +
            "This pattern is called a **back-rank mate**. The black king is trapped by its own pawns.",
        },
        {
          type: "move",
          fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
          text: "**Checkmate in one move.**",
          solution: ["a1a8"],
          goal: "mate",
          hint: "Black's king is stuck behind its pawns. Attack it along the back row.",
          success: "Checkmate! Back-rank mates happen a lot. Remember to give your own king an escape square.",
        },
        {
          type: "move",
          fen: "k7/8/1K6/8/8/8/8/6Q1 w - - 0 1",
          text: "**Checkmate in one move** with your queen. Your king helps by guarding squares next to Black's king.",
          solution: ["g1g8"],
          goal: "mate",
          hint: "Your king already covers a7 and b7. Give check in a way that also covers b8.",
          success: "Checkmate! The queen and king working together.",
        },
        {
          type: "explain",
          fen: "k7/8/1Q6/8/8/8/8/7K b - - 0 1",
          text:
            "One last rule. If the player to move is **not** in check but has **no legal move**, that's **stalemate**, and the game is a **draw**.\n\n" +
            "Here it's Black's turn. The king isn't attacked, but every square it could go to is. Draw! When you're winning, always leave the enemy king a move until you can checkmate.",
        },
      ],
    },
  ],
};
