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
