import { createSlice } from '@reduxjs/toolkit';
import type { EmailTemplate } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type EmailTemplatesState = CrudState<'emailTemplates', EmailTemplate>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateEmailTemplates`.
const initialState: EmailTemplatesState = {
  emailTemplates: [],
};

export const emailTemplatesSlice = createSlice({
  name: 'emailTemplates',
  initialState,
  reducers: {
    ...createCrudReducers<EmailTemplate, 'emailTemplates', 'EmailTemplate'>({
      key: 'emailTemplates',
      singular: 'EmailTemplate',
    }),
  },
});

export const {
  addEmailTemplate,
  updateEmailTemplate,
  deleteEmailTemplate,
  archiveEmailTemplate,
  restoreEmailTemplate,
  hydrateEmailTemplates,
} = emailTemplatesSlice.actions;

export default emailTemplatesSlice.reducer;
