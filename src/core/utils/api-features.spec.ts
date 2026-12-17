import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ApiFeatures, clampPositiveInt } from './api-features';
import { PaginationQueryDto } from './pagination-query.dto';
import type { Query } from 'mongoose';

function createMockQuery() {
  const calls: Record<string, unknown[]> = {
    find: [],
    sort: [],
    select: [],
    skip: [],
    limit: [],
  };
  const countExec = jest.fn().mockResolvedValue(42);
  const modelCountDocuments = jest.fn().mockReturnValue({ exec: countExec });

  const query: Record<string, unknown> = {
    getFilter: jest.fn(() => ({ clinicId: 'clinic-1' })),
    model: {
      countDocuments: modelCountDocuments,
    },
  };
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

  return {
    query: query as unknown as Query<unknown[], unknown>,
    calls,
    modelCountDocuments,
  };
}

describe('ApiFeatures & PaginationQueryDto', () => {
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

  it('always clamps page and limit to positive integers >= 1 even for 0, negative, or NaN inputs', () => {
    expect(clampPositiveInt(0, 10, 100)).toBe(10);
    expect(clampPositiveInt(-5, 0, 100)).toBe(1);
    expect(clampPositiveInt(500, 10, 100)).toBe(100);

    const { query, calls } = createMockQuery();
    const features = new ApiFeatures(query, { page: '-3', limit: '0' });
    features.pagination(0, 100);

    expect(features.pageNumber).toBe(1);
    expect(features.limitNumber).toBe(1);
    expect(calls.skip[0]).toBe(0);
    expect(calls.limit[0]).toBe(1);
  });

  it('counts documents using filter only without invoking limit(0) or skip(0)', async () => {
    const { query, calls, modelCountDocuments } = createMockQuery();
    const features = new ApiFeatures(query, {});

    const total = await features.countDocuments();

    expect(total).toBe(42);
    expect(modelCountDocuments).toHaveBeenCalledWith({ clinicId: 'clinic-1' });
    expect(calls.limit).toHaveLength(0);
    expect(calls.skip).toHaveLength(0);
  });

  it('rejects non-positive or non-integer page/limit in PaginationQueryDto via ValidationPipe', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { limit: '0' },
        { type: 'query', metatype: PaginationQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { limit: '-5' },
        { type: 'query', metatype: PaginationQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { page: '0' },
        { type: 'query', metatype: PaginationQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { limit: 'abc' },
        { type: 'query', metatype: PaginationQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const valid = (await pipe.transform(
      { page: '2', limit: '25' },
      { type: 'query', metatype: PaginationQueryDto },
    )) as PaginationQueryDto;
    expect(valid.page).toBe(2);
    expect(valid.limit).toBe(25);
  });
});
