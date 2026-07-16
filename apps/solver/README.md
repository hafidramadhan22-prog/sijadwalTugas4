# apps/solver — CP-SAT (J4, di-extend J3)
FastAPI stateless: constraints in → schedule out. Zero double booking = hard constraint. API didesain agar J3 menambah constraint (KK match, fairness, jendela) TANPA fork.
Run (setelah scaffold): `uvicorn app.main:app --port 8001`
