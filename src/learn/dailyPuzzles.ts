// The daily puzzle pool. Original beginner positions (mates in 1 or 2, forks, pins,
// skewers, free pieces), each checked with Stockfish by `npm run verify:lessons`.
// The day's puzzle is picked by date in daily.ts, so everyone gets the same one on the same day.
import type { MoveStep } from "./types";

export interface DailyPuzzle extends MoveStep {
  id: string;
  /** Short name of the idea, shown as a tag: "Fork", "Mate in 1", ... */
  theme: string;
  /** A gentle first hint that points at the idea without giving the move away. */
  nudge: string;
}

type Def = Omit<DailyPuzzle, "type">;
const p = (d: Def): DailyPuzzle => ({ type: "move", ...d });

export const DAILY: DailyPuzzle[] = [
  p({
    id: "d-backrank-1",
    theme: "Mate in 1",
    fen: "6k1/5ppp/8/8/8/8/1q3PPP/3R2K1 w - - 0 1",
    text: "Black's queen is eyeing your position, but it's your move. **Find checkmate.**",
    solution: ["d1d8"],
    goal: "mate",
    nudge: "Look at Black's king. Its own pawns are boxing it in.",
    hint: "The back row (the 8th rank) has no defenders. Your rook can get there.",
    success:
      "**Rd8#** is a back-rank mate. The king's own pawns on f7, g7 and h7 block every escape square, and nothing can block or take the rook.\n\n" +
      "**Watch for it in your games:** when your king is castled behind three pawns, moving one of them (like h3) gives it an escape square.",
  }),
  p({
    id: "d-hanging-queen",
    theme: "Free piece",
    fen: "rnb1kbnr/pppp1ppp/8/4p1q1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
    text: "Black brought the queen out early. **Punish it.**",
    solution: ["f3g5"],
    nudge: "Check what each of your pieces is attacking.",
    hint: "Your knight on f3 can jump to g5.",
    success:
      "**Nxg5** wins the queen for free. Nothing was guarding it, so it was simply hanging.\n\n" +
      "Before every move, ask: **what is my opponent's last move attacking, and what did it leave unguarded?** Here the answer was the queen itself.",
  }),
  p({
    id: "d-royal-fork",
    theme: "Fork",
    fen: "r3kbnr/pp3ppp/2p5/1N6/8/8/PPP2PPP/R3KB1R w KQkq - 0 1",
    text: "Your knight is attacked by the pawn on c6, but don't retreat. **Find a fork.**",
    solution: ["b5c7", "e8d7", "c7a8"],
    nudge: "Knights love squares that attack two things at once.",
    hint: "From c7, a knight attacks both e8 and a8.",
    success:
      "**Nc7+** checks the king and attacks the rook at the same time. The king must move, and then **Nxa8** takes the rook.\n\n" +
      "Checks are the strongest forks, because your opponent has no time to save the other piece.",
  }),
  p({
    id: "d-smother",
    theme: "Mate in 1",
    fen: "6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1",
    text: "Black's king is tucked in the corner with its own pieces around it. **Find checkmate.**",
    solution: ["g5f7"],
    goal: "mate",
    nudge: "The king has no free squares at all. One check is enough.",
    hint: "Which piece can give check that a rook and pawns can't block? It jumps.",
    success:
      "**Nf7#** is a **smothered mate**: the king is surrounded by its own pieces, and a knight's check can't be blocked.\n\n" +
      "Knights are the only pieces whose checks can never be blocked, so a boxed-in king fears them most.",
  }),
  p({
    id: "d-black-backrank",
    theme: "Mate in 1",
    fen: "3r2k1/5ppp/2Q5/8/8/8/5PPP/6K1 b - - 0 1",
    text: "You're Black this time. White's queen is far away. **Find checkmate.**",
    solution: ["d8d1"],
    goal: "mate",
    nudge: "White's king is stuck behind its own pawns too.",
    hint: "Your rook can reach the first rank.",
    success:
      "**Rd1#**. Same back-rank idea as White uses, just from the other side. White's queen on c6 can't get back to block.\n\n" +
      "Patterns work for both colours: once you know one, you'll spot it for and against you.",
  }),
  p({
    id: "d-free-knight",
    theme: "Free piece",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 4",
    text: "White's knight just took a pawn on e5. **Is it safe there?**",
    solution: ["c6e5"],
    nudge: "Count who attacks e5 and who defends it.",
    hint: "Your knight on c6 attacks e5, and no white piece protects it.",
    success:
      "**Nxe5** wins a whole knight. White's knight took a pawn but nothing was defending it.\n\n" +
      "Count attackers and defenders: one attacker (your knight) and zero defenders means the piece is free.",
  }),
  p({
    id: "d-pawn-fork",
    theme: "Fork",
    fen: "4k2r/ppp2ppp/2n1n3/8/3P4/6N1/PPP2PPP/2BR2K1 w - - 0 1",
    text: "Black's knights are standing side by side. **Win one of them with a pawn.**",
    solution: ["d4d5"],
    nudge: "Pawns attack diagonally forward. Which square hits both knights?",
    hint: "Push the d-pawn one square.",
    success:
      "**d5** attacks the knights on c6 and e6 at once. Black can move only one, and your pawn takes the other.\n\n" +
      "A pawn is worth the least, so forking two pieces with one is a great trade.",
  }),
  p({
    id: "d-queen-bishop-mate",
    theme: "Mate in 1",
    fen: "r2q1rk1/ppp2pp1/8/7Q/8/3B4/PPP2PPP/R5K1 w - - 0 1",
    text: "Your queen and bishop are both aiming at the same square. **Find checkmate.**",
    solution: ["h5h7"],
    goal: "mate",
    nudge: "Follow the bishop's diagonal all the way to Black's king.",
    hint: "The bishop on d3 guards h7, so the queen can go there safely.",
    success:
      "**Qh7#**. The queen checks the king, and the bishop on d3 protects her, so the king can't take. The rook on f8 blocks the only escape.\n\n" +
      "Queen plus a helper on the same square is the most common mate in real games.",
  }),
  p({
    id: "d-two-targets",
    theme: "Free piece",
    fen: "r2qk2r/ppp2ppp/3p4/4n3/1b2P3/P4N2/1PPP1PPP/R1BQKB1R w KQkq - 0 1",
    text: "You can take a knight or a bishop. **One of them is free and the other is a trap.** Which?",
    solution: ["a3b4"],
    wrong: { f3e5: "The knight on e5 is protected by the pawn on d6. After dxe5 you've just traded pieces." },
    nudge: "Look at what protects each black piece.",
    hint: "The bishop on b4 has no defenders. Your a-pawn attacks it.",
    success:
      "**axb4** wins the bishop for free. Taking on e5 would just be a trade, because the d6 pawn protects the knight.\n\n" +
      "Always check whether a piece is **defended** before you grab it.",
  }),
  p({
    id: "d-queen-fork",
    theme: "Fork",
    fen: "r5k1/p5pp/7n/5p2/8/8/5PPP/3Q2K1 w - - 0 1",
    text: "Black's king and rook are both loose. **Attack them together with your queen.**",
    solution: ["d1d5", "g8h8", "d5a8"],
    nudge: "Find one square where your queen gives check and also sees the rook.",
    hint: "The d5 square is on the same diagonal as g8 and as a8.",
    success:
      "**Qd5+** checks the king and hits the rook on a8. Black has to deal with the check, so **Qxa8** takes the rook.\n\n" +
      "The queen moves in eight directions, which makes her a great forking piece.",
  }),
  p({
    id: "d-double-rooks",
    theme: "Mate in 2",
    fen: "2r3k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1",
    text: "Your two rooks are stacked on the d-file. **Checkmate in two moves.**",
    solution: ["d2d8", "c8d8", "d1d8"],
    goal: "mate",
    nudge: "Black has only one defender of the back rank.",
    hint: "Give check on d8. If the rook takes, your second rook takes back.",
    success:
      "**Rd8+ Rxd8 Rxd8#**. The first rook is a sacrifice that pulls Black's only back-rank defender away, and the second rook mates.\n\n" +
      "Two rooks on the same file (called **doubled rooks**) are much stronger than two apart.",
  }),
  p({
    id: "d-black-fork",
    theme: "Fork",
    fen: "r1bqkbnr/pppp1ppp/8/4p2Q/1n2P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 3",
    text: "White's queen went hunting early. **Use your knight to win something big.**",
    solution: ["b4c2", "e1d1", "c2a1"],
    nudge: "Your knight is two jumps from White's king.",
    hint: "On c2 your knight checks the king and attacks the rook on a1.",
    success:
      "**Nxc2+** forks the king and the rook. With the queen gone from d1, nothing guards c2, and after the king moves you take the rook.\n\n" +
      "When the queen leaves home early, the squares she was guarding (like c2) become weak.",
  }),
  p({
    id: "d-black-f2-mate",
    theme: "Mate in 1",
    fen: "rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/2N5/PPPP1PPP/R1BQKBNR b KQkq - 0 4",
    text: "Your queen and bishop both point at the same weak square. **Find checkmate.**",
    solution: ["h4f2"],
    goal: "mate",
    nudge: "The pawn on f2 is protected only by White's king.",
    hint: "Your bishop on c5 also aims at f2, so your queen can take there safely.",
    success:
      "**Qxf2#**. The bishop protects the queen, so the king can't take, and White's own pieces block every escape.\n\n" +
      "f2 (and f7 for Black) is the weakest square at the start, because only the king defends it. Keep an eye on it in your own games.",
  }),
  p({
    id: "d-skewer",
    theme: "Skewer",
    fen: "6q1/6pp/4k3/8/8/8/4BPPP/6K1 w - - 0 1",
    text: "Black's king and queen are lined up on a diagonal. **Win the queen.**",
    solution: ["e2c4", "e6e5", "c4g8"],
    nudge: "If you attack the king, it has to move out of the way.",
    hint: "Give check from c4. When the king steps aside, the queen behind it is exposed.",
    success:
      "**Bc4+** is a **skewer**: you attack the king, it must move, and the queen behind it falls with **Bxg8**.\n\n" +
      "A skewer is like a pin in reverse. The more valuable piece is in front and is forced to move.",
  }),
  p({
    id: "d-pin-queen",
    theme: "Pin",
    fen: "4k3/pp1q1ppp/8/8/P7/5N2/1P3PPP/5BK1 w - - 0 1",
    text: "Black's queen is standing right in front of the king. **Win her.**",
    solution: ["f1b5"],
    nudge: "A piece in front of its king can't step off the line.",
    hint: "Put your bishop on the diagonal that runs from the queen to the king. Your a-pawn will protect it.",
    success:
      "**Bb5** pins the queen to the king. She can't move off the diagonal, and if she takes the bishop, **axb5** wins her.\n\n" +
      "Pieces standing on the same line as their king are always in danger of a pin.",
  }),
  p({
    id: "d-discovered",
    theme: "Discovered attack",
    fen: "4k3/pp3ppp/8/1q6/4N3/8/PP3PPP/4R1K1 w - - 0 1",
    text: "Your rook is aiming at Black's king, with your own knight in the way. **Move the knight with a purpose.**",
    solution: ["e4d6|e4c3", "e8d8", "d6b5|c3b5"],
    nudge: "When the knight moves, the rook gives check. Where should the knight go?",
    hint: "Move the knight to a square where it attacks the queen on b5.",
    success:
      "**Nd6+** is a **discovered check**: the rook checks the king, and the knight attacks the queen at the same time. Black can't do both, so you win the queen.\n\n" +
      "Whenever your piece blocks a line to the enemy king, look for a move that unmasks it.",
  }),
  p({
    id: "d-long-diagonal",
    theme: "Free piece",
    fen: "rnbqkbnr/p1pp1ppp/8/1p2p3/8/6P1/PPPPPPBP/RNBQK1NR w KQkq - 0 3",
    text: "Black has pushed two pawns. **What did that leave unguarded?**",
    solution: ["g2a8"],
    nudge: "Follow your bishop's long diagonal to the end.",
    hint: "Your bishop on g2 sees all the way to a8. Nothing is in the way now.",
    success:
      "**Bxa8** wins a whole rook. Moving the b-pawn opened the long diagonal, and nothing defends a8.\n\n" +
      "A bishop on g2 (or b2) watches the whole long diagonal. Always check where it ends.",
  }),
  p({
    id: "d-king-queen-mate",
    theme: "Mate in 1",
    fen: "7k/7p/5K2/8/8/8/8/6Q1 w - - 0 1",
    text: "Your king is close to Black's king. **Find checkmate.**",
    solution: ["g1g7"],
    goal: "mate",
    nudge: "Your queen needs a square next to the king that your own king protects.",
    hint: "Your king on f6 protects g7.",
    success:
      "**Qg7#**. The queen checks, the king can't take her because your king guards g7, and every escape square is covered.\n\n" +
      "This is called the **kiss of death**: queen right next to the king, protected by a friend.",
  }),
  p({
    id: "d-long-diagonal-mate",
    theme: "Mate in 1",
    fen: "r5k1/p4p1p/1p4pQ/8/8/8/1B3PPP/6K1 w - - 0 1",
    text: "Your bishop on b2 is aiming across the whole board. **Find checkmate.**",
    solution: ["h6g7"],
    goal: "mate",
    nudge: "Follow the bishop's diagonal toward Black's king.",
    hint: "The bishop protects g7.",
    success:
      "**Qg7#**. The bishop on b2 guards g7 from across the board, so the king can't take the queen and has nowhere to go.\n\n" +
      "Long-range pieces can support an attack from far away. Look along their lines.",
  }),
  p({
    id: "d-knight-double",
    theme: "Fork",
    fen: "2k5/1pq1rppp/p5n1/8/8/2N5/PPPQ1PPP/5RK1 w - - 0 1",
    text: "Black's queen and rook are near each other. **Attack both with one move.**",
    solution: ["c3d5"],
    nudge: "Which square is a knight's jump from both c7 and e7?",
    hint: "Your knight can jump to d5.",
    success:
      "**Nd5** forks the queen on c7 and the rook on e7. Black saves the queen, and you take the rook.\n\n" +
      "Pieces on the same colour square a knight's jump apart are fork targets. Watch for them on both sides.",
  }),
];
