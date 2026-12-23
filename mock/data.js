// 📝 AMC 8 practice test (mock), Bobby 2026-12-22. Two original forms written for the hub; every question and key checked by a
// separate blind reviewer (all 50 keys matched, wording fixes applied). Eric takes form A, Ellis form B, so they can't share answers.
// t = topic, q = question, c = choices A-E, a = answer, s = short solution shown after the test.
window.AMC_MOCK = { assign: { eric: "A", ellis: "B" }, minutes: 40, forms: {
"A": [
{
"t": "equations",
"q": "What is the value of 2026 − 1999 + 74 − 101?",
"c": [
"0",
"2",
"27",
"100",
"202"
],
"a": "A",
"s": "2026 − 1999 = 27, 27 + 74 = 101, 101 − 101 = 0.",
"id": "A1"
},
{
"t": "ratios",
"q": "A recipe uses 3 cups of flour for every 2 cups of sugar. Maya uses 12 cups of flour. How many cups of sugar does she need?",
"c": [
"4",
"6",
"7",
"8",
"18"
],
"a": "D",
"s": "12 cups of flour is 4 times 3, so she needs 4 × 2 = 8 cups of sugar.",
"id": "A2"
},
{
"t": "polygons",
"q": "A rectangle has perimeter 30 and length 9. What is its area?",
"c": [
"36",
"45",
"54",
"60",
"81"
],
"a": "C",
"s": "Length + width = 15, so the width is 6. Area = 9 × 6 = 54.",
"id": "A3"
},
{
"t": "stats",
"q": "The mean of five numbers is 12. One number is removed, and the mean of the other four is 10. What number was removed?",
"c": [
"2",
"10",
"12",
"18",
"20"
],
"a": "E",
"s": "The five add to 60 and the four add to 40, so the removed number is 20.",
"id": "A4"
},
{
"t": "factors",
"q": "How many positive divisors does 72 have?",
"c": [
"8",
"9",
"10",
"12",
"14"
],
"a": "D",
"s": "72 = 2³ × 3², so it has (3+1)(2+1) = 12 divisors.",
"id": "A5"
},
{
"t": "parity",
"q": "What is the sum of the first 50 positive odd numbers minus the sum of the first 50 positive even numbers?",
"c": [
"−100",
"−50",
"0",
"50",
"100"
],
"a": "B",
"s": "Pair them: (1−2) + (3−4) + … + (99−100) is 50 pairs of −1, so −50.",
"id": "A6"
},
{
"t": "logic",
"q": "Amy says, “Bo is lying.” Bo says, “Cy is lying.” Cy says, “Amy and Bo are both lying.” Each person either always tells the truth or always lies. Who is telling the truth?",
"c": [
"Amy only",
"Cy only",
"Amy and Cy",
"Bo and Cy",
"Bo only"
],
"a": "E",
"s": "If Cy told the truth, Amy and Bo would both lie, but Amy lying means Bo tells the truth. So Cy lies, Bo is right that Cy lies, and Amy is wrong about Bo. Only Bo tells the truth.",
"id": "A7"
},
{
"t": "probability",
"q": "Two fair six-sided dice are rolled. What is the probability that the sum is 8?",
"c": [
"1/9",
"5/36",
"1/6",
"7/36",
"1/4"
],
"a": "B",
"s": "The pairs are (2,6), (3,5), (4,4), (5,3), (6,2): 5 of 36.",
"id": "A8"
},
{
"t": "counting",
"q": "How many three-digit positive integers have digits that add up to 5?",
"c": [
"6",
"9",
"10",
"12",
"15"
],
"a": "E",
"s": "Let the first digit be a + 1 with a + b + c = 4. That is C(6,2) = 15 ways.",
"id": "A9"
},
{
"t": "sequences",
"q": "The sequence 7, 11, 15, 19, … goes up by 4 each time. What is the 50th term?",
"c": [
"203",
"207",
"211",
"215",
"219"
],
"a": "A",
"s": "The 50th term is 7 + 49 × 4 = 203.",
"id": "A10"
},
{
"t": "triangles",
"q": "A right triangle has legs 9 and 12. What is the length of the altitude from the right angle to the hypotenuse?",
"c": [
"6",
"6.6",
"7",
"7.2",
"7.5"
],
"a": "D",
"s": "The hypotenuse is 15. The area is 9 × 12 ÷ 2 = 54 = 15 × h ÷ 2, so h = 108 ÷ 15 = 7.2.",
"id": "A11"
},
{
"t": "volumes",
"q": "A cube has a total surface area of 150 square centimeters. What is its volume, in cubic centimeters?",
"c": [
"25",
"64",
"100",
"125",
"216"
],
"a": "D",
"s": "Each face is 150 ÷ 6 = 25, so an edge is 5 and the volume is 125.",
"id": "A12"
},
{
"t": "equations",
"q": "Pens cost $3 and notebooks cost $5. Leo buys 11 items and spends exactly $43. How many notebooks did he buy?",
"c": [
"1",
"2",
"3",
"4",
"5"
],
"a": "E",
"s": "If all 11 were pens he'd spend $33. Each notebook adds $2, and $43 − $33 = $10, so 5 notebooks.",
"id": "A13"
},
{
"t": "sequences",
"q": "What is the units digit of 7 to the power 2026 (7²⁰²⁶)?",
"c": [
"1",
"3",
"5",
"7",
"9"
],
"a": "E",
"s": "Units digits of powers of 7 repeat 7, 9, 3, 1. 2026 leaves remainder 2 when divided by 4, so the digit is 9.",
"id": "A14"
},
{
"t": "ratios",
"q": "A jacket's price goes up 20%. Then the new price goes down 25%. The final price is what percent of the original price?",
"c": [
"90%",
"95%",
"100%",
"105%",
"110%"
],
"a": "A",
"s": "1.2 × 0.75 = 0.9, so 90%.",
"id": "A15"
},
{
"t": "circles",
"q": "A circle fits exactly inside a square with side length 10, touching all four sides. What is the area of the part of the square outside the circle?",
"c": [
"100 − 50π",
"100 − 25π",
"100 − 10π",
"25π",
"100 − 5π"
],
"a": "B",
"s": "The radius is 5, so the circle's area is 25π. The square's area is 100. So the part outside is 100 − 25π.",
"id": "A16"
},
{
"t": "counting",
"q": "Five different books, including a red book and a blue book, go on a shelf. The red book and the blue book must be next to each other. In how many ways can the five books be arranged?",
"c": [
"24",
"36",
"40",
"48",
"120"
],
"a": "D",
"s": "Glue the red and blue books together: 4! = 24 arrangements, times 2 orders for the pair = 48.",
"id": "A17"
},
{
"t": "bases",
"q": "The number 213 in base 4 equals what number in base 10?",
"c": [
"27",
"33",
"39",
"45",
"213"
],
"a": "C",
"s": "2 × 16 + 1 × 4 + 3 = 39.",
"id": "A18"
},
{
"t": "probability",
"q": "A bag has 4 red marbles and 6 blue marbles. Two marbles are drawn without putting the first back. What is the probability that both are red?",
"c": [
"1/15",
"2/15",
"4/25",
"1/5",
"4/15"
],
"a": "B",
"s": "4/10 × 3/9 = 12/90 = 2/15.",
"id": "A19"
},
{
"t": "factors",
"q": "What is the smallest positive integer n so that 120 × n is a perfect square?",
"c": [
"30",
"40",
"45",
"60",
"120"
],
"a": "A",
"s": "120 = 2³ × 3 × 5. Each prime needs an even power, so multiply by 2 × 3 × 5 = 30.",
"id": "A20"
},
{
"t": "polygons",
"q": "Each exterior angle of a regular polygon is 24°. How many diagonals does the polygon have?",
"c": [
"84",
"90",
"96",
"105",
"120"
],
"a": "B",
"s": "360 ÷ 24 = 15 sides. Each corner connects to 12 others by diagonals: 15 × 12 ÷ 2 = 90.",
"id": "A21"
},
{
"t": "stats",
"q": "Five test scores are whole numbers. Their mean is 84, their median is 85, and their only mode is 88. What is the least possible value of the lowest score?",
"c": [
"70",
"73",
"75",
"77",
"79"
],
"a": "C",
"s": "The scores add to 420. The middle one is 85, and 88 must appear at least twice, so the top two are 88 and 88. The bottom two add to 420 − 85 − 176 = 159. The second score can't be 85 (then 85 would tie 88 as a mode), so it's at most 84, and the lowest is at least 159 − 84 = 75.",
"id": "A22"
},
{
"t": "counting",
"q": "A 3-by-4 grid is made of 12 unit squares. How many rectangles of any size can be found in the grid? (Squares count as rectangles.)",
"c": [
"60",
"64",
"72",
"84",
"90"
],
"a": "A",
"s": "Pick 2 of the 4 horizontal lines and 2 of the 5 vertical lines: 6 × 10 = 60.",
"id": "A23"
},
{
"t": "factors",
"q": "How many positive integers less than 1000 are divisible by 3 or by 5, but not by both?",
"c": [
"334",
"368",
"400",
"466",
"532"
],
"a": "C",
"s": "333 are multiples of 3, 199 of 5, 66 of 15. 333 + 199 − 2 × 66 = 400.",
"id": "A24"
},
{
"t": "triangles",
"q": "Square ABCD has side length 6. E is the midpoint of side BC and F is the midpoint of side CD. What is the area of triangle AEF?",
"c": [
"9",
"12",
"13.5",
"15",
"18"
],
"a": "C",
"s": "Cut off the three corner triangles from the square: 36 − 9 − 9 − 4.5 = 13.5.",
"id": "A25"
}
],
"B": [
{
"t": "equations",
"q": "What is 12 × 25 − 4 × 75 + 2026?",
"c": [
"0",
"1026",
"1726",
"2000",
"2026"
],
"a": "E",
"s": "12 × 25 = 300 and 4 × 75 = 300, so the answer is 2026.",
"id": "B1"
},
{
"t": "ratios",
"q": "A car goes 150 miles in 2.5 hours. At the same speed, how far does it go in 4 hours?",
"c": [
"200",
"220",
"240",
"250",
"300"
],
"a": "C",
"s": "150 ÷ 2.5 = 60 miles per hour, and 60 × 4 = 240.",
"id": "B2"
},
{
"t": "polygons",
"q": "A square and an equilateral triangle have the same perimeter. Each side of the triangle is 8. What is the area of the square?",
"c": [
"16",
"24",
"32",
"36",
"64"
],
"a": "D",
"s": "The perimeter is 24, so each side of the square is 6 and its area is 36.",
"id": "B3"
},
{
"t": "stats",
"q": "What is the median of 3, 9, 4, 12, 7, 15?",
"c": [
"8",
"8.5",
"9",
"9.5",
"10"
],
"a": "A",
"s": "In order: 3, 4, 7, 9, 12, 15. The middle two are 7 and 9, so the median is 8.",
"id": "B4"
},
{
"t": "factors",
"q": "What is the greatest common divisor of 84 and 126?",
"c": [
"6",
"14",
"21",
"42",
"252"
],
"a": "D",
"s": "84 = 2² × 3 × 7 and 126 = 2 × 3² × 7, so the GCD is 2 × 3 × 7 = 42.",
"id": "B5"
},
{
"t": "parity",
"q": "a and b are integers, and a + b is odd. Which of these must be odd?",
"c": [
"ab",
"a² + b²",
"a − b + 1",
"2a + 3b",
"a + 2b"
],
"a": "B",
"s": "One of a, b is odd and the other even. Then a² + b² is odd + even = odd. The others can be even (try a = 1, b = 2 and a = 2, b = 1).",
"id": "B6"
},
{
"t": "logic",
"q": "Four runners, Ana, Ben, Cal and Dev, finish a race with no ties. Ana finished ahead of Ben. Dev finished ahead of Cal. Ben was not last, and Ana was not first. Who finished first?",
"c": [
"Ana",
"Ben",
"Cal",
"Dev",
"It can't be decided"
],
"a": "D",
"s": "Ben is not last, and not first (Ana is ahead of him), and Ana is not first, so Ben is 3rd and Ana is 2nd. Dev is ahead of Cal, so Dev is 1st and Cal is 4th.",
"id": "B7"
},
{
"t": "probability",
"q": "A fair coin is flipped 3 times. What is the probability of getting at least two heads?",
"c": [
"1/8",
"1/4",
"3/8",
"1/2",
"5/8"
],
"a": "D",
"s": "HHT, HTH, THH and HHH: 4 of 8 = 1/2.",
"id": "B8"
},
{
"t": "counting",
"q": "How many even four-digit numbers can be made from the digits 1, 2, 3, 4, 5 if no digit is used more than once?",
"c": [
"48",
"60",
"72",
"96",
"120"
],
"a": "A",
"s": "The last digit is 2 or 4 (2 ways). The other three places use 3 of the 4 digits left: 4 × 3 × 2 = 24. 2 × 24 = 48.",
"id": "B9"
},
{
"t": "sequences",
"q": "In the sequence 1, 4, 9, 16, 25, …, what is the 20th term minus the 19th term?",
"c": [
"19",
"37",
"38",
"39",
"41"
],
"a": "D",
"s": "20² − 19² = 400 − 361 = 39.",
"id": "B10"
},
{
"t": "triangles",
"q": "A triangle has sides 10, 10 and 12. What is its area?",
"c": [
"40",
"48",
"50",
"60",
"96"
],
"a": "B",
"s": "The height to the side of 12 splits it into 6 and 6, so the height is √(100 − 36) = 8. Area = 12 × 8 ÷ 2 = 48.",
"id": "B11"
},
{
"t": "volumes",
"q": "A 2 × 3 × 4 box is painted on the outside and then cut into 24 unit cubes. How many of the small cubes have paint on exactly two faces?",
"c": [
"4",
"6",
"8",
"10",
"12"
],
"a": "E",
"s": "Cubes with exactly two painted faces sit on an edge of the box but not at a corner. An edge of length L has L − 2 of them. The box has 4 edges of each length 2, 3 and 4: 4 × (0 + 1 + 2) = 12.",
"id": "B12"
},
{
"t": "equations",
"q": "Adult tickets cost $8 and child tickets cost $5. 30 tickets were sold for $195 in all. How many adult tickets were sold?",
"c": [
"15",
"18",
"20",
"22",
"25"
],
"a": "A",
"s": "30 child tickets would be $150. Each adult ticket adds $3, and $45 ÷ $3 = 15.",
"id": "B13"
},
{
"t": "bases",
"q": "When 100 is written in base 3, what is the sum of its digits?",
"c": [
"3",
"4",
"5",
"6",
"8"
],
"a": "B",
"s": "100 = 81 + 2 × 9 + 1, which is 10201 in base 3. The digits add to 4.",
"id": "B14"
},
{
"t": "ratios",
"q": "The ratio of boys to girls in a class is 3 : 5. After 4 more boys join, the ratio is 1 : 1. How many students were in the class at first?",
"c": [
"8",
"10",
"12",
"14",
"16"
],
"a": "E",
"s": "Boys 3k, girls 5k. 3k + 4 = 5k gives k = 2, so 6 + 10 = 16 students.",
"id": "B15"
},
{
"t": "circles",
"q": "A circle has circumference 10π. A square is drawn inside it with all four corners on the circle. What is the area of the square?",
"c": [
"25",
"40",
"50",
"75",
"100"
],
"a": "C",
"s": "The diameter is 10, which is the square's diagonal. Area = 10 × 10 ÷ 2 = 50.",
"id": "B16"
},
{
"t": "counting",
"q": "A club has 5 boys and 4 girls. How many ways can a committee of 3 be chosen if it must include at least one girl?",
"c": [
"56",
"64",
"68",
"70",
"74"
],
"a": "E",
"s": "All committees: C(9,3) = 84. All-boy committees: C(5,3) = 10. 84 − 10 = 74.",
"id": "B17"
},
{
"t": "probability",
"q": "Two fair six-sided dice are rolled. What is the probability that the product of the two numbers is odd?",
"c": [
"1/6",
"1/4",
"1/3",
"1/2",
"3/4"
],
"a": "B",
"s": "Both dice must be odd: 3/6 × 3/6 = 1/4.",
"id": "B18"
},
{
"t": "factors",
"q": "How many positive integers less than 100 have exactly 3 positive divisors?",
"c": [
"4",
"5",
"6",
"8",
"9"
],
"a": "A",
"s": "Only squares of primes have exactly 3 divisors: 4, 9, 25, 49.",
"id": "B19"
},
{
"t": "polygons",
"q": "Each interior angle of a regular polygon is 150°. How many diagonals does the polygon have?",
"c": [
"44",
"48",
"54",
"60",
"66"
],
"a": "C",
"s": "Each exterior angle is 30°, so there are 360 ÷ 30 = 12 sides. Diagonals = 12 × 9 ÷ 2 = 54.",
"id": "B20"
},
{
"t": "stats",
"q": "The mean of 6 numbers is 15. A 7th number is added and the mean becomes 16. Then an 8th number is added and the mean becomes 17. What is the 8th number?",
"c": [
"18",
"20",
"21",
"22",
"24"
],
"a": "E",
"s": "The totals are 6 × 15 = 90, then 7 × 16 = 112, then 8 × 17 = 136. The 8th number is 136 − 112 = 24.",
"id": "B21"
},
{
"t": "sequences",
"q": "What is the remainder when 2 to the power 2026 (2²⁰²⁶) is divided by 7?",
"c": [
"2",
"3",
"4",
"5",
"6"
],
"a": "A",
"s": "Powers of 2 leave remainders 2, 4, 1, 2, 4, 1, … when divided by 7. 2026 = 3 × 675 + 1, so the remainder is 2.",
"id": "B22"
},
{
"t": "equations",
"q": "If x + 1/x = 5, what is x² + 1/x²?",
"c": [
"21",
"23",
"24",
"25",
"27"
],
"a": "B",
"s": "Square both sides: x² + 2 + 1/x² = 25, so x² + 1/x² = 23.",
"id": "B23"
},
{
"t": "counting",
"q": "You walk from (0, 0) to (4, 3), moving one unit right or one unit up at each step. How many different paths pass through the point (2, 1)?",
"c": [
"12",
"15",
"18",
"24",
"35"
],
"a": "C",
"s": "To (2, 1): C(3,1) = 3 ways. From (2, 1) to (4, 3): C(4,2) = 6 ways. 3 × 6 = 18.",
"id": "B24"
},
{
"t": "triangles",
"q": "Triangle ABC has side lengths 13, 14 and 15. What is its area?",
"c": [
"72",
"78",
"84",
"90",
"96"
],
"a": "C",
"s": "Drop the height to the side of 14: it splits it into 5 and 9, and the height is 12 (5-12-13 and 9-12-15 triangles). Area = 14 × 12 ÷ 2 = 84.",
"id": "B25"
}
]
} };
