// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyFlightFormValues,
  flightToFormValues,
  formValuesToFlight,
  validateFlightForm,
} from '@/shared/utils/validation';
import type { FlightFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<FlightFormValues> = {}): FlightFormValues => ({
  ...emptyFlightFormValues,
  clientName: 'Ada',
  airlineId: 'a1',
  from: 'CAI',
  to: 'HRG',
  bookedBy: 'Employee 1',
  departureDate: '2024-01-02',
  departureTime: '09:00',
  arrivalTime: '11:00',
  passengers: '2',
  clientPrice: '150',
  ticketCost: '80',
  amountPaid: '50',
  ...over,
});

describe('flight validation', () => {
  it('accepts a complete one-way flight', () => {
    expect(validateFlightForm(valid())).toEqual({});
  });

  it('requires the client, airline, route, employee and departure', () => {
    expect(validateFlightForm(valid({ clientName: '' })).clientName).toBe('validation.required');
    expect(validateFlightForm(valid({ airlineId: '' })).airlineId).toBe('validation.selectAirline');
    expect(validateFlightForm(valid({ from: '' })).from).toBe('validation.required');
    expect(validateFlightForm(valid({ to: '  ' })).to).toBe('validation.required');
    expect(validateFlightForm(valid({ bookedBy: '' })).bookedBy).toBe('validation.required');
    expect(validateFlightForm(valid({ departureDate: '' })).departureDate).toBe('validation.required');
    expect(validateFlightForm(valid({ departureTime: '' })).departureTime).toBe('validation.required');
  });

  it('requires the arrival time to be after the departure time', () => {
    expect(validateFlightForm(valid({ arrivalTime: '09:00' })).arrivalTime).toBe('validation.timeAfterFrom');
    expect(validateFlightForm(valid({ arrivalTime: '08:00' })).arrivalTime).toBe('validation.timeAfterFrom');
  });

  it('requires a return date only for round trips', () => {
    expect(validateFlightForm(valid({ flightType: 'round-trip' })).returnDate).toBe('validation.required');
    expect(validateFlightForm(valid({ flightType: 'round-trip', returnDate: '2024-01-10' }))).toEqual({});
    expect(validateFlightForm(valid({ flightType: 'one-way', returnDate: '' }))).toEqual({});
  });

  it('requires at least one whole passenger', () => {
    expect(validateFlightForm(valid({ passengers: '' })).passengers).toBe('validation.required');
    expect(validateFlightForm(valid({ passengers: 'abc' })).passengers).toBe('validation.required');
    expect(validateFlightForm(valid({ passengers: '0' })).passengers).toBe('validation.minOne');
    expect(validateFlightForm(valid({ passengers: '2.5' })).passengers).toBe('validation.minOne');
  });

  it('requires positive client price and ticket cost', () => {
    expect(validateFlightForm(valid({ clientPrice: '0' })).clientPrice).toBe('validation.positiveNumber');
    expect(validateFlightForm(valid({ ticketCost: '-1' })).ticketCost).toBe('validation.positiveNumber');
  });

  it('bounds the amount paid by the client price', () => {
    expect(validateFlightForm(valid({ amountPaid: '-1' })).amountPaid).toBe('validation.positiveNumber');
    expect(validateFlightForm(valid({ amountPaid: '151' })).amountPaid).toBe('validation.paidExceedsTotal');
    expect(validateFlightForm(valid({ amountPaid: '' }))).toEqual({});
  });

  it('enforces the profit-split contract', () => {
    expect(validateFlightForm(valid({ profitSplitMode: 'equal' })).secondEmployee).toBe(
      'validation.secondEmployeeRequired',
    );
    expect(validateFlightForm(valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '40' })).splitSum).toBe(
      'validation.splitSum',
    );
    expect(
      validateFlightForm(valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '60' })),
    ).toEqual({});
  });

  it('round-trips a stored flight', () => {
    const stored = {
      _id: 'f1',
      clientName: 'Ada',
      airlineId: 'a1',
      pnr: 'PNR',
      flightCode: 'MS999',
      from: 'CAI',
      to: 'HRG',
      departureDate: '2024-01-02',
      departureTime: '09:00',
      arrivalTime: '11:00',
      flightType: 'round-trip',
      returnDate: '2024-01-10',
      ticketClass: 'business',
      passengers: 2,
      clientPrice: 150,
      clientCurrency: 'EGP',
      ticketCost: 80,
      ticketCostCurrency: 'EGP',
      amountPaid: 50,
      bookedBy: 'E',
      createdAt: 'x',
    } as never;
    const values = flightToFormValues(stored);
    expect(values.passengers).toBe('2');
    expect(values.flightType).toBe('round-trip');
    expect(values.ticketClass).toBe('business');

    const flight = formValuesToFlight(values, stored, '+20100');
    expect(flight.passengers).toBe(2);
    expect(flight.clientPrice).toBe(150);
    expect(flight.returnDate).toBe('2024-01-10');
    expect(flight.clientPhone).toBe('+20100');
  });
});
