import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { Car, OperationalCost } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type CarsState = CrudState<'cars', Car>;

interface CarCostPayload {
  carId: string;
  cost: OperationalCost;
}

interface RemoveCostPayload {
  carId: string;
  costId: string;
}

// ARCH-004: initialState is pure; hydrated at boot via `hydrateCars`.
const initialState: CarsState = {
  cars: [],
};

export const carsSlice = createSlice({
  name: 'cars',
  initialState,
  reducers: {
    ...createCrudReducers<Car, 'cars', 'Car'>({ key: 'cars', singular: 'Car' }),
    addOperationalCost(state, action: PayloadAction<CarCostPayload>) {
      const car = state.cars.find((c) => c._id === action.payload.carId);
      if (!car) return;
      car.operationalCosts = [...(car.operationalCosts ?? []), action.payload.cost];
      car.updatedAt = new Date().toISOString();
    },
    updateOperationalCost(state, action: PayloadAction<CarCostPayload>) {
      const car = state.cars.find((c) => c._id === action.payload.carId);
      if (!car) return;
      car.operationalCosts = (car.operationalCosts ?? []).map((c) =>
        c.id === action.payload.cost.id ? action.payload.cost : c,
      );
      car.updatedAt = new Date().toISOString();
    },
    removeOperationalCost(state, action: PayloadAction<RemoveCostPayload>) {
      const car = state.cars.find((c) => c._id === action.payload.carId);
      if (!car) return;
      car.operationalCosts = (car.operationalCosts ?? []).filter(
        (c) => c.id !== action.payload.costId,
      );
      car.updatedAt = new Date().toISOString();
    },
  },
});

export const {
  addCar,
  updateCar,
  deleteCar,
  archiveCar,
  restoreCar,
  addOperationalCost,
  updateOperationalCost,
  removeOperationalCost,
  hydrateCars,
} = carsSlice.actions;

export default carsSlice.reducer;
