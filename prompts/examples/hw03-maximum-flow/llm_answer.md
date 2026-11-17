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
\textbf{Homework 03:} The Maximum Flow Problem\\
\textbf{Deadline:} November 30, 2026, 11:59 PM
\end{center}
\vspace{0.65em}

% ---------- Blocks 2-5: opening paragraph, decision variables, given information, modeling device
In this homework, you will implement a Python script that solves the maximum flow problem using CPLEX. Consider a water utility that pumps water from a reservoir to a city through a network of pipelines and pumping stations. This network consists of, say, $N$ nodes (i.e., the reservoir, the pumping stations, and the city) and a set of arcs (i.e., the pipelines). Each pipeline carries water in one direction only, and the amount of water that can be pumped through it per hour is limited by its capacity. A pumping station cannot store water, so all the water that enters a station must leave it. The problem is to find how much water should be pumped through each pipeline so that the total amount of water sent from the reservoir to the city per hour is as large as possible. The decision variables are
\begin{align*}
x_{ij} &= \text{the amount of water pumped through arc } (i, j) \text{ per hour},
\end{align*}
and the given information includes
\begin{align*}
\mathcal{A} &= \text{set of arcs},\\
N &= \text{number of nodes},\\
\mathcal{N} &= \text{set of nodes (i.e., } \{1, 2, \dots, N\}\text{)},\\
s &= \text{source node (i.e., reservoir)},\\
t &= \text{sink node (i.e., city)},\\
u_{ij} &= \text{capacity of arc } (i, j).
\end{align*}
We should then introduce an artificial arc (i.e., arc $(t, s)$ with unlimited capacity) into the problem definition. This arc returns the water that reaches the city back to the reservoir, so the flow on the artificial arc (i.e., $x_{ts}$) is equal to the total amount of water sent from the reservoir to the city. For each node $i$, we should write a constraint over the arcs in $\mathcal{A} \cup \{(t, s)\}$; the constraint should ensure that the total flow leaving node $i$ is equal to the total flow entering node $i$. These are called flow balance constraints.

% ---------- Block 6: general formulation
The linear programming formulation of this problem becomes
\begin{align*}
\text{maximize} \quad & z = x_{ts}\\
\text{subject to:} \quad & \sum_{j : (i, j) \in \mathcal{A} \cup \{(t, s)\}} x_{ij} - \sum_{j : (j, i) \in \mathcal{A} \cup \{(t, s)\}} x_{ji} = 0 \qquad i \in \mathcal{N}\\
& 0 \leq x_{ij} \leq u_{ij} \qquad (i, j) \in \mathcal{A}\\
& 0 \leq x_{ts}.
\end{align*}

% ---------- Block 7: fully written-out example (one slot per variable, in the fixed variable order)
An example of a maximum flow problem with six nodes (i.e., $N = 6$) is given as
\begin{align*}
\text{maximize} \quad & z = x_{61}\\
\text{subject to:} \quad & {}+ x_{12} + x_{13} \gap{x_{23}} \gap{x_{24}} \gap{x_{25}} \gap{x_{26}} \gap{x_{34}} \gap{x_{46}} \gap{x_{56}} - x_{61} = 0\\
& {}- x_{12} \gap{x_{13}} + x_{23} + x_{24} + x_{25} + x_{26} \gap{x_{34}} \gap{x_{46}} \gap{x_{56}} \gap{x_{61}} = 0\\
& \gap{x_{12}} - x_{13} - x_{23} \gap{x_{24}} \gap{x_{25}} \gap{x_{26}} + x_{34} \gap{x_{46}} \gap{x_{56}} \gap{x_{61}} = 0\\
& \gap{x_{12}} \gap{x_{13}} \gap{x_{23}} - x_{24} \gap{x_{25}} \gap{x_{26}} - x_{34} + x_{46} \gap{x_{56}} \gap{x_{61}} = 0\\
& \gap{x_{12}} \gap{x_{13}} \gap{x_{23}} \gap{x_{24}} - x_{25} \gap{x_{26}} \gap{x_{34}} \gap{x_{46}} + x_{56} \gap{x_{61}} = 0\\
& \gap{x_{12}} \gap{x_{13}} \gap{x_{23}} \gap{x_{24}} \gap{x_{25}} - x_{26} \gap{x_{34}} - x_{46} - x_{56} + x_{61} = 0\\
& 0 \leq x_{12} \leq 9\\
& 0 \leq x_{13} \leq 8\\
& 0 \leq x_{23} \leq 7\\
& 0 \leq x_{24} \leq 8\\
& 0 \leq x_{25} \leq 5\\
& 0 \leq x_{26} \leq 4\\
& 0 \leq x_{34} \leq 9\\
& 0 \leq x_{46} \leq 5\\
& 0 \leq x_{56} \leq 6\\
& 0 \leq x_{61}
\end{align*}
where the source node (i.e., $s$) is 1, and the sink node (i.e., $t$) is 6.

% ---------- Block 8: input files
This problem will be represented using one \texttt{.txt} file, namely, \texttt{capacities.txt}. The file contains the arcs (i.e., $\mathcal{A}$) and their capacities (i.e., $u_{ij}$), where each line lists $i$, $j$, and $u_{ij}$ of an arc $(i, j)$, and it is composed of the following lines for the example problem:
\begin{verbatim}
capacities.txt
--------------
1 2 9
1 3 8
2 3 7
2 4 8
2 5 5
2 6 4
3 4 9
4 6 5
5 6 6
\end{verbatim}

% ---------- Block 9: optimal solution (one l column per entry of the longest row)
The optimum solution of the example problem is as follows:
\begin{align*}
\renewcommand{\arraystretch}{1.2}
\begin{array}{*{4}{l@{\hspace{2.7em}}}l}
x_{12}^\star = 9 & x_{13}^\star = 5 & x_{23}^\star = 0 & x_{24}^\star = 0 & x_{25}^\star = 5\\
x_{26}^\star = 4 & x_{34}^\star = 5 & x_{46}^\star = 5 & x_{56}^\star = 5 & x_{61}^\star = 14\\
z^\star = 14.
\end{array}
\end{align*}

% ---------- Block 10: implementation instruction and function signature
Implement your algorithm to solve the maximum flow problem in a single interactive Python notebook. Your notebook should include at least the following function definition that takes the file path of one input file, the source node, and the sink node as parameters and returns the solution found.
\begin{verbatim}
def maximum_flow_problem(capacities_file, s, t):
    # your implementation starts below

    # your implementation ends above
    return(x_star, obj_star)
\end{verbatim}

% ---------- Block 11: submission box (verbatim; only the homework number in the two file names changes)
\noindent\rule{\textwidth}{0.4pt}

\noindent\textbf{What to submit:} You are provided with a template file named as \texttt{0099999\_hw03.ipynb}, where \texttt{99999} should be replaced with your 5-digit student number. You are allowed to change the template file between the following lines.
\begin{verbatim}
    # your implementation starts below

    # your implementation ends above
\end{verbatim}
\noindent You need to submit your source code in a single file (\texttt{0099999\_hw03.py} file that you will download by following ``File'' / ``Save and Export Notebook As...'' / ``Executable Script'' menu items).

\vspace{\baselineskip}
\noindent\textbf{How to submit:} Submit the file you edited to LearnHub by following the exact style mentioned. Submissions that do not follow these guidelines will not be graded.

\vspace{\baselineskip}
\noindent\textbf{Late submission policy:} Late submissions will not be graded.

\vspace{\baselineskip}
\noindent\textbf{Cheating policy:} Very similar submissions will not be graded.

\noindent\rule{\textwidth}{0.4pt}

\end{document}
```

## Answer key (instructor only)

### Example input file

**`capacities.txt`**

```text
1 2 9
1 3 8
2 3 7
2 4 8
2 5 5
2 6 4
3 4 9
4 6 5
5 6 6
```

### Reference solution

```python
import sys

import cplex as cp
import numpy as np
import scipy.sparse as sp


def maximum_flow_problem(capacities_file, s, t):
    # your implementation starts below

    # read the arcs (i, j) and their capacities u_ij, one arc per line
    data = np.loadtxt(capacities_file, ndmin = 2)
    tails = data[:, 0].astype(int)
    heads = data[:, 1].astype(int)
    u = data[:, 2]
    N = int(max(tails.max(), heads.max()))  # number of nodes
    M = data.shape[0]  # number of arcs in the file

    # modeling device: artificial arc (t, s) with unlimited capacity as the last variable
    tails = np.append(tails, t)
    heads = np.append(heads, s)

    # objective vector: maximize z = x_ts
    c = np.zeros(M + 1)
    c[M] = 1

    # flow balance: outflow minus inflow is zero at every node (+1 in row i, -1 in row j)
    rows = np.concatenate((tails - 1, heads - 1))
    cols = np.concatenate((np.arange(M + 1), np.arange(M + 1)))
    vals = np.concatenate((np.ones(M + 1), -np.ones(M + 1)))
    A = sp.coo_matrix((vals, (rows, cols)), shape = (N, M + 1))
    senses = ["E"] * N
    b = np.zeros(N)

    # bounds: 0 <= x_ij <= u_ij for the arcs in the file and 0 <= x_ts
    l = np.zeros(M + 1)
    ub = np.append(u, cp.infinity)

    # build and solve the linear program with CPLEX
    prob = cp.Cplex()
    prob.set_log_stream(None)
    prob.set_results_stream(None)
    prob.set_warning_stream(None)
    prob.objective.set_sense(prob.objective.sense.maximize)
    prob.variables.add(obj = c.tolist(), lb = l.tolist(), ub = ub.tolist())
    prob.linear_constraints.add(senses = senses, rhs = b.tolist())
    prob.linear_constraints.set_coefficients(list(zip(A.row.tolist(), A.col.tolist(), A.data.tolist())))
    prob.solve()

    x_star = np.array(prob.solution.get_values())
    obj_star = prob.solution.get_objective_value()

    # your implementation ends above
    return(x_star, obj_star)


if __name__ == "__main__":
    # usage: python3 reference_solution.py [capacities_file s t]  (default: the example, s = 1, t = 6)
    if len(sys.argv) == 4:
        capacities_file, s, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    else:
        capacities_file, s, t = "capacities.txt", 1, 6
    x_star, obj_star = maximum_flow_problem(capacities_file, s, t)
    print("x_star =", x_star)
    print("obj_star =", obj_star)
```

Running `python3 reference_solution.py` in the folder that holds `capacities.txt` prints

```text
x_star = [ 9.  5.  0.  0.  5.  4.  5.  5.  5. 14.]
obj_star = 14.0
```

### Verification summary

- **Solution.** CPLEX 22.2 (the reference solution above) gives $z^\star = 14$. SciPy `linprog(method="highs")` on the same LP agrees, and so does `networkx.maximum_flow` with four algorithms: Edmonds–Karp, preflow-push, shortest augmenting path and Boykov–Kolmogorov.
- **Optimality certificate.** The cut $S = \{1, 3, 4\}$, $\bar{S} = \{2, 5, 6\}$ is crossed in the forward direction only by arcs $(1, 2)$ and $(4, 6)$. Its capacity is $u_{12} + u_{46} = 9 + 5 = 14 = z^\star$. Enumerating all 16 $s$–$t$ cuts finds exactly one other cut of capacity 14, $S = \{1, 2, 3, 4\}$, with $u_{25} + u_{26} + u_{46} = 5 + 4 + 5 = 14$.
- **Line-by-line check.** The written-out model was parsed back from the `.tex` source and evaluated at the listed solution. Every balance row equals 0:
  - node 1: $9 + 5 - 14$;
  - node 2: $-9 + 0 + 0 + 5 + 4$;
  - node 3: $-5 - 0 + 5$;
  - node 4: $-0 - 5 + 5$;
  - node 5: $-5 + 5$;
  - node 6: $-4 - 5 - 5 + 14$.

  All ten bounds hold. $x_{12}, x_{25}, x_{26}, x_{46}$ are at capacity, and $x_{23} = x_{24} = 0$. The objective recomputes to $z = x_{61} = 14$. Solving the typeset model with CPLEX also gives 14.
- **Uniqueness.** Fix $x_{61} = 14$, then minimize and maximize each of the ten variables with CPLEX. The two values are equal for every variable, so the optimal solution is unique and the description says "The optimum solution". The same result follows by hand. Every maximum flow saturates the forward arcs of every minimum cut and leaves its backward arcs empty. The two minimum cuts therefore force $x_{12} = 9$, $x_{46} = 5$, $x_{23} = x_{24} = 0$, $x_{25} = 5$ and $x_{26} = 4$. Flow balance at nodes 4, 3, 5 and 6 then forces $x_{34} = 5$, $x_{13} = 5$, $x_{56} = 5$ and $x_{61} = 14$.
- **Non-triviality.** Sending water along paths without ever undoing flow stops at 9 under every natural path rule:
  - widest path first: 5 on 1–2–4–6, then 4 on 1–2–6;
  - fewest arcs first: 4 on 1–2–6, then 5 on 1–2–4–6;
  - lexicographic depth-first: 5 on 1–2–3–4–6, then 4 on 1–2–5–6.

  In each case, flow coming from node 2 fills arc $(4, 6)$, which is the only exit of node 3. The minimum cut is not at the source or the sink either: $z^\star = 14$, while 17 units can leave $s$ and 15 can enter $t$.
- **Counts.** The general formulation implies $|\mathcal{N}| = 6$ balance rows, $|\mathcal{A}| + 1 = 10$ variables and $|\mathcal{A}| + 1 = 10$ bound lines (nine capacity bounds plus $0 \leq x_{ts}$). The written-out model matches this exactly: one objective line, six balance rows and ten bound lines. Its $6 \times 10$ constraint matrix has 20 nonzeros, one $+1$ and one $-1$ per column. The solution listing has ten entries plus $z^\star$. `x_star` uses the same order: the arcs in file order, with $x_{61}$ last.
- **Consistency and compilation.** A script parsed `hw.tex` and confirmed the following:
  - the verbatim listing is byte-identical to `capacities.txt`;
  - the model columns follow the file order, with the artificial arc last;
  - the upper bounds equal the file capacities;
  - the given information is sorted;
  - no HW02 leftovers remain.

  `pdflatex` compiles the document to three pages with no errors, warnings or overfull boxes.

### Larger test instance for grading

**`capacities.txt`**: $N = 15$ nodes and 32 arcs. Call `maximum_flow_problem("capacities.txt", 4, 12)`, i.e., $s = 4$ and $t = 12$.

```text
1 12 19
2 12 10
3 14 15
4 3 13
4 10 6
4 13 18
4 14 17
4 15 20
5 2 10
5 6 19
5 8 22
6 1 5
6 12 11
7 1 23
7 9 6
7 14 3
8 9 23
8 12 17
9 12 5
10 2 14
10 5 8
10 7 10
10 11 10
11 2 10
11 9 13
13 1 23
13 8 25
13 11 10
13 14 24
14 6 23
15 5 3
15 7 13
```

Verified optimal objective value: $z^\star = 56$. CPLEX, HiGHS and the four `networkx` algorithms agree, and so does an enumeration of all $2^{13} = 8192$ $s$–$t$ cuts. A minimum cut is $S = \{3, 4, 6, 14, 15\}$, with capacity $u_{4,10} + u_{4,13} + u_{6,1} + u_{6,12} + u_{15,5} + u_{15,7} = 6 + 18 + 5 + 11 + 3 + 13 = 56$.

The optimal flow of this instance is not unique. Grade `obj_star` against 56, and check `x_star` for feasibility instead of comparing it entry by entry. It has 33 entries, with $x_{12,4}$ last. Here $s$ and $t$ are deliberately not 1 and $N$: code that hard-codes $s = 1$ and $t = N$ returns 0.
