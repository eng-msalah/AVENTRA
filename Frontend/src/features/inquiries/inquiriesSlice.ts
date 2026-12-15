import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { Inquiry, InquiryConvertKind, InquiryStatus } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type InquiriesState = CrudState<'inquiries', Inquiry>;

function touch(q: Inquiry): Inquiry {
  return { ...q, updatedAt: new Date().toISOString() };
}

// ARCH-004: initialState is pure; hydrated at boot via `hydrateInquiries`.
const initialState: InquiriesState = {
  inquiries: [],
};

export const inquiriesSlice = createSlice({
  name: 'inquiries',
  initialState,
  reducers: {
    ...createCrudReducers<Inquiry, 'inquiries', 'Inquiry'>({
      key: 'inquiries',
      singular: 'Inquiry',
    }),
    setInquiryStatus(
      state,
      action: PayloadAction<{ id: string; status: InquiryStatus; lostReason?: string }>,
    ) {
      const index = state.inquiries.findIndex((q) => q._id === action.payload.id);
      if (index === -1) return;
      const next = touch(state.inquiries[index]);
      next.status = action.payload.status;
      if (action.payload.status === 'lost') {
        next.lostReason = action.payload.lostReason;
      } else if (action.payload.status !== 'won') {
        next.lostReason = undefined;
      }
      state.inquiries[index] = next;
    },
    /** Marks the inquiry won and records the converted service it produced. */
    convertInquiry(
      state,
      action: PayloadAction<{ id: string; kind: InquiryConvertKind; serviceId: string }>,
    ) {
      const index = state.inquiries.findIndex((q) => q._id === action.payload.id);
      if (index === -1) return;
      const next = touch(state.inquiries[index]);
      next.status = 'won';
      next.lostReason = undefined;
      next.converted = { kind: action.payload.kind, id: action.payload.serviceId };
      state.inquiries[index] = next;
    },
  },
});

export const {
  addInquiry,
  updateInquiry,
  deleteInquiry,
  archiveInquiry,
  restoreInquiry,
  setInquiryStatus,
  convertInquiry,
  hydrateInquiries,
} = inquiriesSlice.actions;

export default inquiriesSlice.reducer;
