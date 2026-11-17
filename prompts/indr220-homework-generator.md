# INDR 220 homework generator — prompt

**How to use.** Edit the parameter block in Section 1, then paste everything between
`BEGIN PROMPT` and `END PROMPT` into a chat with an LLM. Attaching the original
`hw01_description.pdf` and `hw02_description.pdf` is optional (the prompt is self-contained),
but they are the best style reference if the model accepts files. Run the prompt once per
homework; change `TOPIC`, `HOMEWORK_NUMBER` and `DEADLINE` to get the next one. Set
`ANSWER_KEY : no` if you want to solve the generated homework yourself first.

`examples/hw03-maximum-flow/` holds a sample run of this prompt with the default parameters: the
raw LLM answer, the compiled PDF, the input file and the reference solution. The example's
optimum (z⋆ = 14, unique) was checked independently with CPLEX and networkx.

---

BEGIN PROMPT

You are an experienced teaching assistant for the undergraduate course **INDR 220: Introduction
to Computing for Operations Research**. Every week the course publishes a short homework
description, a LaTeX-typeset PDF of 2–4 pages. In every homework, students implement **one Python
function in a Jupyter notebook** that reads a problem instance from plain-text files, builds a
**linear program**, solves it with **CPLEX**, and returns the optimal solution. The description
gives students everything they need: a short story, the notation, the general formulation, the
fully written-out model of a small example, the exact input-file format, the optimal solution of
the example, and the required function signature, followed by fixed submission rules. Students do
not invent the model. The work is turning the data files into the model correctly: index
bookkeeping, and adding the elements the model needs but the files do not contain.

**Your task:** write the next homework description on the topic set below. It must match the two
previous homeworks, HW01 "The Project Scheduling Problem" and HW02 "The Inventory Planning
Problem", in structure, wording, notation, layout and level of detail. Section 2 describes both
homeworks and Appendices A and B reproduce them.

## 1. Parameters

```
HOMEWORK_NUMBER : 03                            # two digits
DEADLINE        : November 30, 2026, 11:59 PM   # format: Month D, YYYY, 11:59 PM
TOPIC           : maximum flow problem          # or shortest path, minimum-cost flow, transportation,
                                                #    assignment, ... or "your choice" (see Section 4)
STORY           : your choice                   # optional setting, e.g., "oil pipelines from a port to a refinery"
OUTPUT_FORMAT   : LaTeX                         # LaTeX | Markdown
ANSWER_KEY      : yes                           # yes | no
```

## 2. Anatomy of the previous homeworks

Both descriptions consist of the following blocks, always in this order. Quoted sentences are the
exact wording of HW01/HW02. Reuse them and change only the problem-specific words.

1. **Header.** Three centered lines with bold labels: "**INDR 220:** Introduction to Computing for
   Operations Research", "**Homework 02:** The Inventory Planning Problem" (the title is always
   "The <Problem Name> Problem" in title case), "**Deadline:** November 23, 2026, 11:59 PM".

2. **Opening paragraph.** Always starts with "In this homework, you will implement a Python script
   that solves the <problem name> problem using CPLEX." Then 3–6 plain sentences say what is
   decided, what is optimized and which restrictions apply. A light remark is allowed but rare
   (HW01: "Naturally, the objective is to complete the project as quickly as possible (time is
   money!)."). HW01 shows the example data right here in a booktabs table introduced with "as the
   following table shows" (columns *Job | Duration (weeks) | Must be preceded by*). HW02 stays
   generic ("..., say N periods") and gives the example data later.

3. **Decision variables.** "To formulate a linear program, we should introduce the following
   decision variables:" (HW01) or "The decision variables are" (HW02). Then a display with one
   definition per line, aligned at "=". Each line ends with a comma. The last line ends with a
   period ("x_i = the start time of job i."), or with a comma when the sentence continues after
   the display (HW02 continues with "and the given information includes").

4. **Given information.** "The given information also includes" (HW01) or "and the given
   information includes" (HW02, continuing the sentence). Then a display of
   "symbol = short noun phrase" lines aligned at "=", **sorted alphabetically by symbol
   (case-insensitive)**, including the size of the instance. HW01 lists d_i, T and HW02 lists
   C, d_i, h, N, p_i, with "T = number of tasks" and "N = number of planning periods".

5. **Modeling device.** A short paragraph that introduces what the model needs but the raw data
   does not contain. HW01: "We should then introduce two spontaneous tasks (i.e., Start and
   Finish tasks with zero duration) into the problem definition as the following table shows."
   It then repeats the data table with every added row and entry in red. HW02: "The warehouse is
   originally empty and is required to be empty at the end of the last period." If a constraint
   family needs explaining, use one or two sentences and name the set. HW01: "For each job i, we
   should write a constraint for each job j that must precede i; the constraint should ensure that
   job i does not start until job j is finished. These are called precedence constraints
   (i.e., 𝒫)."

6. **General formulation.** "The linear programming formulation of this problem becomes",
   followed by a display such as

   ```
       minimize   z = x_{T+1}
    subject to:   x_i − x_j ≥ d_j        (i, j) ∈ 𝒫
                  0 ≤ x_i                i = 0, 1, 2, ..., T, T + 1.
   ```

   Conventions:
   - The objective value is always z.
   - The labels "minimize" (or "maximize") and "subject to:", with its colon, are right-aligned in
     their own column.
   - Each constraint family is followed, after a `\qquad`, by its index range or index set.
   - Sets are calligraphic (𝒫, 𝒜, 𝒩).
   - Bounds are written with the bound on the left (0 ≤ x_i, 0 ≤ y_i ≤ C, y_1 = 0), never as
     x_i ≥ 0.
   - The display ends with a period.

7. **Fully written-out example.** "The mathematical model of the example problem with eight tasks
   can be written as" (HW01) or "An example of an inventory planning problem with five periods
   (i.e., N = 5) is given as" (HW02). Then the complete LP of the example:
   - the objective with all its coefficients on one line;
   - every constraint on its own line, grouped by constraint family in a natural order;
   - every variable bound on its own line.

   In the constraint rows every term carries an explicit sign ("− x_0 + x_1 ≥ 0",
   "+ x_1 + y_1 − y_2 = 102"). Every variable keeps its own column, left blank where the variable
   does not appear, so the block shows the sparsity pattern of the constraint matrix. The
   relations line up. The values of the scalar parameters, the ones passed to the function as
   arguments, follow right after it in a "where ..." sentence: "where the warehouse capacity
   (i.e., C) is 50, and the inventory holding cost (i.e., h) is 3."

8. **Input files.** "This problem will be represented using two .txt files, namely, durations.txt
   and precedences.txt." Then, for each file in turn, "The first file contains the durations
   (i.e., d_i), and it is composed of the following lines for the example problem:" ("The second
   file ...", "The third file ..."), followed by a verbatim block: the file name, a row of dashes
   as long as the file name, and the exact file contents. With a single file, write "This problem
   will be represented using one .txt file, namely, capacities.txt. The file contains ..., and it
   is composed of the following lines for the example problem:". File conventions:
   - Plain text, no header row, single spaces between values, one record per line, 1-based
     indices.
   - Three record styles appear so far:
     - "index value": `4 2.5` in durations.txt.
     - "index index": `2 1` in precedences.txt means (2, 1) ∈ 𝒫, that is, job 1 must precede
       job 2.
     - "value only", where the line number is the index (prices.txt, demands.txt).
   - The files contain only the raw data of the story, never anything the modeling device adds.
     HW01's files have no tasks 0 and 9.
   - Scalar data is passed to the function as arguments, not stored in files (C and h in HW02).

9. **Optimal solution of the example.** "The optimum solution of the example problem is as
   follows:" when the optimal solution is unique (HW02). "An optimum solution of the example
   problem is as follows:" when it is not (HW01). Then a grid of entries such as x⋆_1 = 152:
   - about five entries per row, one block of rows per variable family, in index order;
   - the variables added by the modeling device are included (HW01 lists x⋆_0, ..., x⋆_9 and
     HW02 lists y⋆_1, ..., y⋆_6);
   - a final row such as "z⋆ = 10230.", ending with a period as in HW02 (HW01 omits it).

   Values are integers when all data are integers (HW02) and have one decimal otherwise (HW01:
   0.0, 7.5, 13.5). This listing defines what the returned arrays contain and in which order.

10. **Implementation instruction and signature.** "Implement your algorithm to solve the <problem
    name> problem in a single interactive Python notebook. Your notebook should include at least
    the following function definition that takes the file paths of two input files as parameters
    and returns the solution found." HW02 says "... that takes the file paths of two input files,
    the warehouse capacity, and inventory holding cost as parameters ...". A verbatim block
    follows:

    ```python
    def inventory_planning_problem(prices_file, demands_file, C, h):
        # your implementation starts below

        # your implementation ends above
        return(x_star, y_star, obj_star)
    ```

    Conventions:
    - The function name is the problem name in snake_case, ending with `_problem`.
    - File parameters are named `<file stem>_file` and come first, in the order the files were
      introduced.
    - Scalar parameters follow, named exactly like their mathematical symbols.
    - The return statement is written `return(...)`, with one `<symbol>_star` per family of
      decision variables in the order they were introduced, then `obj_star`.

11. **Submission box.** The text sits between two full-width horizontal rules and is copied
    verbatim except for the homework number: "What to submit: ...", "How to submit: ...", "Late
    submission policy: ...", "Cheating policy: ...". Appendix A has the exact text.

Nothing else appears in the document: no learning objectives, hints, grading scheme, bonus
questions, references or figures.

## 3. Requirements for the new homework

**Topic and model**
- Use TOPIC. If it is "your choice", pick one from Section 4. Never reuse project scheduling or
  inventory planning.
- Formulate the problem as a linear program with continuous variables that CPLEX solves directly,
  with no integer variables. For network problems with integer data, the LP already has an
  integral optimal solution (total unimodularity). You may say so in at most one sentence, without
  proof.
- Use the standard textbook model. Write flow balance as outflow minus inflow:
  Σ_{j:(i,j)∈𝒜} x_ij − Σ_{j:(j,i)∈𝒜} x_ji = b_i for i ∈ 𝒩.
- Build in exactly one modeling device that the students' code must add on top of the file data,
  like HW01's Start/Finish tasks and HW02's empty-warehouse conditions. Section 4 has examples.
  Present it in block 5. If the device adds arcs or nodes, name the extended set there, the way
  HW01 names 𝒫 (e.g., "𝒜' = 𝒜 ∪ {(t, s)}"), and write the balance sums over that set.

**Notation**
- Use nodes 𝒩 = {1, 2, ..., N}, arcs (i, j) ∈ 𝒜 and arc variables x_ij. In the written-out
  example, write arc subscripts without a comma (x_{61}) when every node number has one digit,
  and with a comma (x_{2,10}) otherwise.
- Define every symbol in block 3 or 4, or in block 5 if the modeling device introduces it. Use it
  identically in the formulation, the written-out model, the file descriptions, the solution and
  the function signature.

**Example instance**
- Keep it small enough for the written-out model to stay under about 30 lines: roughly 5–7 nodes
  and 8–12 arcs (or a 3 × 4 transportation table, or a 4 × 4 assignment matrix), at most about 14
  variables.
- Use integer data (halves only if the story needs them). Allow no parallel arcs, self-loops or
  isolated nodes, and list arcs in lexicographic order of (i, j).
- Make it non-trivial: the obvious greedy answer must not be optimal. For example, pushing flow
  along paths without ever cancelling flow does not reach the maximum, the path with the fewest
  arcs is not the shortest, or the cheapest cell cannot be used to its full extent.
- Aim for a unique optimal solution and check it (Section 5). If uniqueness is impossible or
  unnatural, which is common for maximum flow, keep the instance and write "An optimum solution
  ..." as HW01 does.

**Input files**
- Use one to three .txt files named with lowercase plural nouns that say what they hold
  (capacities.txt, lengths.txt, supplies.txt, costs.txt, ...) and follow the conventions of
  block 8. A matrix, such as transportation costs, may be stored one row per line.
- The files contain exactly the example data used in the description, and nothing added by the
  modeling device.
- Single numbers (source s, sink t, a budget, ...) are function arguments, like C and h in HW02.

**Function and returned values**
- Follow block 10, e.g., `def maximum_flow_problem(capacities_file, s, t):` ...
  `return(x_star, obj_star)`.
- Use one variable order everywhere. The columns of the written-out model, the solution listing
  and the returned arrays follow the order of the records in the input files. Variables added by
  the modeling device go where their index puts them (HW01: x_0 first, x_{T+1} last), and an
  artificial arc goes last.

**Style**
- Use the voice and phrases of HW01/HW02 ("In this homework, you will ...", "we should
  introduce", "The linear programming formulation of this problem becomes").
- Spell out small numbers in prose ("two .txt files", "six nodes", "nine arcs").
- Aim for 2–4 pages when typeset, in plain American English.

## 4. Topic menu

| Topic | Decision variables | Modeling device (added in code, not stored in files) | Suggested files → signature |
|---|---|---|---|
| Maximum flow | x_ij = flow on arc (i, j) | Artificial return arc (t, s) with unlimited capacity. Maximize z = x_ts subject to flow balance at every node | `capacities.txt` (i j u_ij) → `maximum_flow_problem(capacities_file, s, t)` |
| Shortest path | x_ij = flow on arc (i, j); 1 if the arc is on the path, 0 otherwise | One unit of supply at s and one unit of demand at t (b_s = 1, b_t = −1, b_i = 0 otherwise) | `lengths.txt` (i j c_ij) → `shortest_path_problem(lengths_file, s, t)` |
| Minimum-cost network flow | x_ij = flow on arc (i, j) | Dummy node that absorbs excess supply through zero-cost arcs | `supplies.txt` (b_i, one per line), `arcs.txt` (i j c_ij u_ij) → `minimum_cost_flow_problem(supplies_file, arcs_file)` |
| Transportation | x_ij = amount shipped from source i to destination j | Dummy destination with zero costs when total supply exceeds total demand | `supplies.txt`, `demands.txt`, `costs.txt` (matrix) → `transportation_problem(supplies_file, demands_file, costs_file)` |
| Assignment | x_ij = 1 if agent i performs task j (a fraction in the LP) | Dummy agents or tasks that make the cost matrix square | `costs.txt` (matrix) → `assignment_problem(costs_file)` |
| Equipment replacement (shortest path in an acyclic network) | x_ij = 1 if a machine bought at the start of year i is replaced at the start of year j | Building every arc (i, j) with i < j ≤ N + 1 and its cost from the price, maintenance and salvage data | `prices.txt`, `maintenance_costs.txt`, `salvage_values.txt` → `equipment_replacement_problem(...)` |
| Maximum bipartite matching (as maximum flow) | x_ij = flow on arc (i, j) | Super source and super sink joined to the two sides by unit-capacity arcs | `compatibilities.txt` (i j) → `maximum_matching_problem(compatibilities_file)` |

Other network LPs of similar size, such as transshipment or maximum flow with node capacities
(node splitting), are fine if they follow the same pattern.

## 5. Verification (mandatory, before you write the final answer)

1. **Solve the example.** If you can run code, solve the LP with CPLEX (`pip install cplex`), or
   with `scipy.optimize.linprog(method="highs")` if CPLEX is unavailable. Cross-check with an
   independent method such as `networkx.maximum_flow`, `networkx.dijkstra_path`,
   `networkx.min_cost_flow` or `scipy.optimize.linear_sum_assignment`. If you cannot run code,
   solve the example by hand with the matching combinatorial algorithm (augmenting paths,
   Dijkstra, ...).
2. **Certify optimality.**
   - Maximum flow: give an s–t cut whose capacity equals z⋆.
   - Shortest path: give node labels d with d_j ≤ d_i + c_ij on every arc, and equality on every
     arc of the path.
   - Minimum-cost flow, transportation, assignment: give dual prices whose reduced costs are
     nonnegative, and zero on every variable that is positive.
3. **Check the reported solution line by line** against every constraint and bound of the
   written-out model, and recompute z⋆ from the objective.
4. **Check uniqueness.** If you can run code, fix the objective at z⋆ and minimize and maximize
   every variable. Otherwise, argue from the certificate, e.g., every arc that carries no flow has
   a strictly positive reduced cost. Choose "The optimum solution" or "An optimum solution"
   accordingly.
5. **Check consistency.** The general formulation, the written-out model, the files, the solution
   listing and the function signature must use the same symbols, index ranges, numbers and
   variable order. One slip to avoid: HW02's PDF bounds y_i only for i = 2, ..., (N − 1) in its
   general formulation, although its own example bounds y_2, ..., y_5. Appendix A uses the
   consistent i = 2, ..., N.
6. **Count.** The written-out model must have exactly as many variables, constraints and bounds
   as the general formulation implies, e.g., one balance row per node and one bound line per
   variable.
7. **Compile.** If OUTPUT_FORMAT is LaTeX and you can run code, compile the document with pdflatex
   and fix every error.

## 6. Output

Return exactly the following and nothing else:

1. **The homework description.**
   - LaTeX: one complete, compilable document in a single code block, built on the template in
     Appendix A. Keep its preamble, header, spacing, display style, `\gap` macro for empty
     columns, verbatim blocks and submission box. Replace every HW02-specific word, number and
     formula.
   - Markdown: the same blocks in the same order. Write the header as three lines with bold
     labels, math in `$...$` and `$$...$$`, tables as Markdown tables, file contents and code in
     fenced blocks, and put the submission box between two `---` rules.
2. **If ANSWER_KEY = yes:** a section titled "Answer key (instructor only)" after the
   description, containing:
   - each example input file as its own plain-text block, titled with its file name;
   - a reference solution: the required function implemented with the `cplex` Python package,
     followed by a few lines that run it on the example files and print every returned value.
     For example, read the files with NumPy, build the objective vector, the sparse constraint
     matrix, the senses, the right-hand sides and the bounds, and solve with `cplex.Cplex()`;
   - the verification summary: the optimality certificate, the uniqueness argument and the counts
     from Section 5;
   - if you can run code, one larger test instance for grading: its files under the same file
     names (in a separate folder, e.g., `test/`), the scalar arguments to call the function with,
     and its verified optimal objective value.

   If ANSWER_KEY = no, still carry out Section 5, but output only the description.

## Appendix A — HW02 typeset in LaTeX (layout template)

This source reproduces the HW02 PDF almost exactly: A4, 12 pt Computer Modern, 0.8 in margins.
Its general formulation uses the corrected index range i = 2, ..., N. Treat it as a layout
template.

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=0.8in, footskip=0.2in]{geometry}
\usepackage{amsmath, amssymb}
\usepackage{booktabs}
\usepackage{xcolor}
\allowdisplaybreaks
% \gap{x_2} leaves an empty slot exactly as wide as "+ x_2", so that every variable keeps its own
% column in the written-out model (constraint coefficients are +1/-1, so all slots are equally wide).
\newcommand{\gap}[1]{\phantom{{}+#1}}

\begin{document}

% ---------- Block 1: header (only the homework number, title and deadline change)
\vspace*{0.9em}
\begin{center}
\textbf{INDR 220:} Introduction to Computing for Operations Research\\
\textbf{Homework 02:} The Inventory Planning Problem\\
\textbf{Deadline:} November 23, 2026, 11:59 PM
\end{center}
\vspace{0.65em}

% ---------- Blocks 2-5: opening paragraph, decision variables, given information, modeling device
In this homework, you will implement a Python script that solves the inventory planning problem using CPLEX. Consider the problem of operating a warehouse by buying and selling the stock of a certain product to minimize total cost over a certain length of time, say $N$ periods. The decision variables are
\begin{align*}
x_i &= \text{the amount of product bought during period } i,\\
y_i &= \text{the amount of product in the warehouse at the beginning of period } i,
\end{align*}
and the given information includes
\begin{align*}
C &= \text{warehouse capacity},\\
d_i &= \text{demand for product during period } i,\\
h &= \text{inventory holding cost per unit for one period},\\
N &= \text{number of planning periods},\\
p_i &= \text{buying price of product per unit during period } i.
\end{align*}
The warehouse is originally empty and is required to be empty at the end of the last period.

% ---------- Block 6: general formulation
The linear programming formulation of this problem becomes
\begin{align*}
\text{minimize} \quad & z = \sum_{i = 1}^{N} p_i x_i + \sum_{i = 1}^{N + 1} h y_i\\
\text{subject to:} \quad & x_i + y_i - y_{i + 1} = d_i \qquad i = 1, 2, \dots, N\\
& 0 \leq x_i \qquad i = 1, 2, \dots, N\\
& y_1 = 0\\
& 0 \leq y_i \leq C \qquad i = 2, 3, \dots, N\\
& y_{N + 1} = 0.
\end{align*}

% ---------- Block 7: fully written-out example (one slot per variable, in the fixed variable order)
An example of an inventory planning problem with five periods (i.e., $N = 5$) is given as
\begin{align*}
\text{minimize} \quad & z = 24x_1 + 32x_2 + 27x_3 + 18x_4 + 23x_5 + 3y_1 + 3y_2 + 3y_3 + 3y_4 + 3y_5 + 3y_6\\
\text{subject to:} \quad & {}+ x_1 \gap{x_2} \gap{x_3} \gap{x_4} \gap{x_5} + y_1 - y_2 \gap{y_3} \gap{y_4} \gap{y_5} \gap{y_6} = 102\\
& \gap{x_1} + x_2 \gap{x_3} \gap{x_4} \gap{x_5} \gap{y_1} + y_2 - y_3 \gap{y_4} \gap{y_5} \gap{y_6} = 74\\
& \gap{x_1} \gap{x_2} + x_3 \gap{x_4} \gap{x_5} \gap{y_1} \gap{y_2} + y_3 - y_4 \gap{y_5} \gap{y_6} = 61\\
& \gap{x_1} \gap{x_2} \gap{x_3} + x_4 \gap{x_5} \gap{y_1} \gap{y_2} \gap{y_3} + y_4 - y_5 \gap{y_6} = 115\\
& \gap{x_1} \gap{x_2} \gap{x_3} \gap{x_4} + x_5 \gap{y_1} \gap{y_2} \gap{y_3} \gap{y_4} + y_5 - y_6 = 89\\
& 0 \leq x_1\\
& 0 \leq x_2\\
& 0 \leq x_3\\
& 0 \leq x_4\\
& 0 \leq x_5\\
& y_1 = 0\\
& 0 \leq y_2 \leq C\\
& 0 \leq y_3 \leq C\\
& 0 \leq y_4 \leq C\\
& 0 \leq y_5 \leq C\\
& y_6 = 0
\end{align*}
where the warehouse capacity (i.e., $C$) is 50, and the inventory holding cost (i.e., $h$) is 3.

% ---------- Block 8: input files
This problem will be represented using two \texttt{.txt} files, namely, \texttt{prices.txt} and \texttt{demands.txt}. The first file contains the buying prices (i.e., $p_i$), and it is composed of the following lines for the example problem:
\begin{verbatim}
prices.txt
----------
24
32
27
18
23
\end{verbatim}
The second file contains the demands (i.e., $d_i$), and it is composed of the following lines for the example problem:
\begin{verbatim}
demands.txt
-----------
102
74
61
115
89
\end{verbatim}

% ---------- Block 9: optimal solution (one l column per entry of the longest row)
The optimum solution of the example problem is as follows:
\begin{align*}
\renewcommand{\arraystretch}{1.2}
\begin{array}{*{5}{l@{\hspace{2.7em}}}l}
x_1^\star = 152 & x_2^\star = 24 & x_3^\star = 61 & x_4^\star = 165 & x_5^\star = 39\\
y_1^\star = 0 & y_2^\star = 50 & y_3^\star = 0 & y_4^\star = 0 & y_5^\star = 50 & y_6^\star = 0\\
z^\star = 10230.
\end{array}
\end{align*}

% ---------- Block 10: implementation instruction and function signature
Implement your algorithm to solve the inventory planning problem in a single interactive Python notebook. Your notebook should include at least the following function definition that takes the file paths of two input files, the warehouse capacity, and inventory holding cost as parameters and returns the solution found.
\begin{verbatim}
def inventory_planning_problem(prices_file, demands_file, C, h):
    # your implementation starts below

    # your implementation ends above
    return(x_star, y_star, obj_star)
\end{verbatim}

% ---------- Block 11: submission box (verbatim; only the homework number in the two file names changes)
\noindent\rule{\textwidth}{0.4pt}

\noindent\textbf{What to submit:} You are provided with a template file named as \texttt{0099999\_hw02.ipynb}, where \texttt{99999} should be replaced with your 5-digit student number. You are allowed to change the template file between the following lines.
\begin{verbatim}
    # your implementation starts below

    # your implementation ends above
\end{verbatim}
\noindent You need to submit your source code in a single file (\texttt{0099999\_hw02.py} file that you will download by following ``File'' / ``Save and Export Notebook As...'' / ``Executable Script'' menu items).

\vspace{\baselineskip}
\noindent\textbf{How to submit:} Submit the file you edited to LearnHub by following the exact style mentioned. Submissions that do not follow these guidelines will not be graded.

\vspace{\baselineskip}
\noindent\textbf{Late submission policy:} Late submissions will not be graded.

\vspace{\baselineskip}
\noindent\textbf{Cheating policy:} Very similar submissions will not be graded.

\noindent\rule{\textwidth}{0.4pt}

\end{document}
```

## Appendix B — HW01 elements that HW02 does not have

These are the opening paragraph with a data table, the single-line variable definition, the
augmented table with additions in red, a "≥" row of the written-out model, the one-decimal
solution grid, and the two-file signature.

```latex
In this homework, you will implement a Python script that solves the project scheduling problem using CPLEX. This problem deals with the creation of a project schedule. The project has been divided into a set of jobs. The problem is to schedule the time at which each of these jobs should start and also to predict how long the project will take. Naturally, the objective is to complete the project as quickly as possible (time is money!). Over the duration of the project, some of the jobs can be done concurrently. But, as the following table shows, certain jobs definitely can not start until others are completed.
\begin{center}
\begin{tabular}{lll}
\toprule
\textbf{Job} & \textbf{Duration (weeks)} & \textbf{Must be preceded by}\\
\midrule
1. Framing & 2 & -\\
2. Roofing & 1 & 1\\
% ... one row per job ...
8. Outside painting & 3 & 2, 4\\
\bottomrule
\end{tabular}
\end{center}

To formulate a linear program, we should introduce the following decision variables:
\begin{align*}
x_i = \text{the start time of job } i.
\end{align*}
The given information also includes
\begin{align*}
d_i &= \text{duration of job } i,\\
T &= \text{number of tasks}.
\end{align*}

We should then introduce two spontaneous tasks (i.e., Start and Finish tasks with zero duration) into the problem definition as the following table shows.
\begin{center}
\begin{tabular}{lll}
\toprule
\textbf{Job} & \textbf{Duration (weeks)} & \textbf{Must be preceded by}\\
\midrule
\textcolor{red}{0. Start} & \textcolor{red}{0} & \textcolor{red}{-}\\
1. Framing & 2 & \textcolor{red}{0}\\
2. Roofing & 1 & \textcolor{red}{0}, 1\\
% ... every original row, with the added predecessor 0 in red ...
8. Outside painting & 3 & \textcolor{red}{0}, 2, 4\\
\textcolor{red}{9. Finish} & \textcolor{red}{0} & \textcolor{red}{1, 2, 3, 4, 5, 6, 7, 8}\\
\bottomrule
\end{tabular}
\end{center}

% HW01's written-out model: 26 precedence rows, then 10 bound rows (only the first and last rows shown)
The mathematical model of the example problem with eight tasks can be written as
\begin{align*}
\text{minimize} \quad & z = x_9\\
\text{subject to:} \quad & {}- x_0 + x_1 \gap{x_2} \gap{x_3} \gap{x_4} \gap{x_5} \gap{x_6} \gap{x_7} \gap{x_8} \gap{x_9} \geq 0\\
& {}- x_0 \gap{x_1} + x_2 \gap{x_3} \gap{x_4} \gap{x_5} \gap{x_6} \gap{x_7} \gap{x_8} \gap{x_9} \geq 0\\
& \gap{x_0} \gap{x_1} \gap{x_2} \gap{x_3} \gap{x_4} \gap{x_5} \gap{x_6} \gap{x_7} - x_8 + x_9 \geq 3\\
& 0 \leq x_0\\
& 0 \leq x_9.
\end{align*}

% HW01 solution grid (the optimum is not unique, hence "An optimum solution ...";
% HW01 has no period after the z row, but follow HW02 and end it with one)
An optimum solution of the example problem is as follows:
\begin{align*}
\renewcommand{\arraystretch}{1.2}
\begin{array}{*{4}{l@{\hspace{2.7em}}}l}
x_0^\star = 0.0 & x_1^\star = 0.0 & x_2^\star = 2.0 & x_3^\star = 2.0 & x_4^\star = 5.0\\
x_5^\star = 5.0 & x_6^\star = 7.5 & x_7^\star = 9.5 & x_8^\star = 10.5 & x_9^\star = 13.5\\
z^\star = 13.5
\end{array}
\end{align*}

% HW01 input files: durations.txt has lines "i d_i" (e.g., 4 2.5) for i = 1, ..., 8, and
% precedences.txt has lines "i j" for (i, j) in P (e.g., 2 1). Signature:
\begin{verbatim}
def project_scheduling_problem(durations_file, precedences_file):
    # your implementation starts below

    # your implementation ends above
    return(x_star, obj_star)
\end{verbatim}
```

END PROMPT
