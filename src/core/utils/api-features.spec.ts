import { ApiFeatures } from './api-features';
import type { Query } from 'mongoose';

function createMockQuery() {
  const calls: Record<string, unknown[]> = {
    find: [],
    sort: [],
    select: [],
    skip: [],
    limit: [],
  };
  const query: Record<string, jest.Mock> = {};
  query.find = jest.fn((arg: unknown) => {
    calls.find.push(arg);
    return query;
  });
  query.sort = jest.fn((arg: unknown) => {
    calls.sort.push(arg);
    return query;
  });
  query.select = jest.fn((arg: unknown) => {
    calls.select.push(arg);
    return query;
  });
  query.skip = jest.fn((arg: unknown) => {
    calls.skip.push(arg);
    return query;
  });
  query.limit = jest.fn((arg: unknown) => {
    calls.limit.push(arg);
    return query;
  });
  return { query: query as unknown as Query<unknown[], unknown>, calls };
}

describe('ApiFeatures', () => {
  it('excludes pagination/date/clinicId params and safely transforms comparison operators', () => {
    const { query, calls } = createMockQuery();
    const features = new ApiFeatures(query, {
      page: '2',
      limit: '15',
      sort: 'name,-createdAt',
      fields: 'name,phone',
      search: '+212',
      date: '2026-12-06',
      day: '6',
      month: '12',
      year: '2026',
      clinicId: '507f1f77bcf86cd799439011',
      country: 'Egypt',
      age: { gte: '18', lte: '60' },
    });

    features.filter().search(['name', 'phone']).sort().fields().pagination();

    expect(calls.find[0]).toEqual({
      country: 'Egypt',
      age: { $gte: '18', $lte: '60' },
    });
    expect(calls.find[1]).toEqual({
      $or: [
        { name: { $regex: '\\+212', $options: 'i' } },
        { phone: { $regex: '\\+212', $options: 'i' } },
      ],
    });
    expect(calls.sort[0]).toBe('name -createdAt');
    expect(calls.select[0]).toBe('name phone');
    expect(calls.skip[0]).toBe(15);
    expect(calls.limit[0]).toBe(15);
    expect(features.pageNumber).toBe(2);
    expect(features.limitNumber).toBe(15);
  });

  it('defaults page to 1 and limit to 10 when invalid values are provided', () => {
    const { query, calls } = createMockQuery();
    const features = new ApiFeatures(query, { page: '-3', limit: 'abc' });

    features.pagination();

    expect(features.pageNumber).toBe(1);
    expect(features.limitNumber).toBe(10);
    expect(calls.skip[0]).toBe(0);
    expect(calls.limit[0]).toBe(10);
  });
});
