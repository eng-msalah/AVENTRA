import { createSlice } from '@reduxjs/toolkit';
import type { TouristCity } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type CitiesState = CrudState<'cities', TouristCity>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateCities`.
const initialState: CitiesState = {
  cities: [],
};

export const citiesSlice = createSlice({
  name: 'cities',
  initialState,
  reducers: {
    ...createCrudReducers<TouristCity, 'cities', 'City', false>({
      key: 'cities',
      singular: 'City',
      addTo: 'back',
      withArchive: false,
      hydrateGuard: true,
    }),
  },
});

export const { addCity, updateCity, deleteCity, hydrateCities } = citiesSlice.actions;

export default citiesSlice.reducer;
