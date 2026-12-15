import { createSlice } from '@reduxjs/toolkit';
import type { Employee } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type EmployeesState = CrudState<'employees', Employee>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateEmployees`.
const initialState: EmployeesState = {
  employees: [],
};

export const employeesSlice = createSlice({
  name: 'employees',
  initialState,
  reducers: {
    ...createCrudReducers<Employee, 'employees', 'Employee'>({
      key: 'employees',
      singular: 'Employee',
    }),
  },
});

export const {
  addEmployee,
  updateEmployee,
  deleteEmployee,
  archiveEmployee,
  restoreEmployee,
  hydrateEmployees,
} = employeesSlice.actions;

export default employeesSlice.reducer;
