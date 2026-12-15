// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';

import inquiriesReducer from '@/features/inquiries/inquiriesSlice';
import hotelsReducer from '@/features/hotels/hotelsSlice';
import employeesReducer from '@/features/employees/employeesSlice';
import clientsReducer from '@/features/clients/clientsSlice';
import citiesReducer from '@/features/cities/citiesSlice';
import authReducer from '@/features/auth/authSlice';
import settingsReducer, { setLanguage } from '@/features/settings/settingsSlice';
import { loadLanguage, type Language } from '@/shared/i18n';
import type { Inquiry } from '@/shared/types';
import { InquiryForm } from '../InquiryForm';

const RAW_TITLE_KEY = /inquiries\.form\.title\.(add|edit)/i;

const editingInquiry: Inquiry = {
  _id: '507f1f77bcf86cd799439011',
  clientName: 'Ada Lovelace',
  inquiryType: 'hotel',
  notes: '',
  status: 'new',
  assignedTo: '',
  createdAt: '2026-10-25T00:00:00.000Z',
};

function renderForm(lang: Language, editing: Inquiry | null = null) {
  const store = configureStore({
    reducer: {
      inquiries: inquiriesReducer,
      hotels: hotelsReducer,
      employees: employeesReducer,
      clients: clientsReducer,
      cities: citiesReducer,
      auth: authReducer,
      settings: settingsReducer,
    },
  });
  store.dispatch(setLanguage(lang));

  render(
    <Provider store={store}>
      <InquiryForm open editing={editing} onClose={() => {}} />
    </Provider>,
  );
}

function expectLocalizedTitle(title: string) {
  const dialog = screen.getByRole('dialog', { name: title });
  const eyebrow = dialog.querySelector('.ff-banner__eyebrow');

  expect(eyebrow).toHaveTextContent(title);
  expect(dialog).not.toHaveTextContent(RAW_TITLE_KEY);
}

beforeAll(async () => {
  await Promise.all([loadLanguage('en'), loadLanguage('ar')]);
});

afterEach(() => {
  cleanup();
});

describe('InquiryForm title', () => {
  it('localizes the add-inquiry title in English', () => {
    renderForm('en');
    expectLocalizedTitle('New inquiry');
  });

  it('localizes the add-inquiry title in Arabic', () => {
    renderForm('ar');
    expectLocalizedTitle('استفسار جديد');
  });

  it('localizes the edit-inquiry title without changing edit mode', () => {
    renderForm('en', editingInquiry);
    expectLocalizedTitle('Edit inquiry');
    expect(screen.queryByRole('dialog', { name: 'New inquiry' })).not.toBeInTheDocument();
  });
});
