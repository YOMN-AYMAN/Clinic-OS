import { Query } from 'mongoose';

export type SearchQueryParams = Record<string, unknown>;

const DEFAULT_EXCLUDED_FIELDS = [
  'page',
  'limit',
  'sort',
  'fields',
  'search',
  'date',
  'day',
  'month',
  'year',
  'tzOffset',
  'timezone',
  'clinicId',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function clampPositiveInt(
  value: unknown,
  fallback: number,
  max?: number,
): number {
  const safeFallback = Math.max(1, Math.floor(fallback));
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return max !== undefined ? Math.min(safeFallback, max) : safeFallback;
  }
  const integer = Math.max(1, Math.floor(parsed));
  return max !== undefined ? Math.min(integer, max) : integer;
}

export class ApiFeatures<T> {
  public mongooseQuery: Query<T[], T>;
  public searchQuery: SearchQueryParams;
  public pageNumber = 1;
  public limitNumber = 10;

  constructor(
    mongooseQuery: Query<T[], T>,
    searchQuery: SearchQueryParams = {},
  ) {
    this.mongooseQuery = mongooseQuery;
    this.searchQuery = searchQuery ?? {};
  }

  pagination(defaultLimit = 10, maxLimit = 100): this {
    const safeMax = Math.max(1, Math.floor(maxLimit));
    const pageNumber = clampPositiveInt(this.searchQuery.page, 1);
    const limit = clampPositiveInt(
      this.searchQuery.limit,
      defaultLimit,
      safeMax,
    );

    const skip = (pageNumber - 1) * limit;
    this.pageNumber = pageNumber;
    this.limitNumber = limit;
    this.mongooseQuery = this.mongooseQuery.skip(skip).limit(limit);
    return this;
  }

  async countDocuments(): Promise<number> {
    const filter = this.mongooseQuery.getFilter();
    return this.mongooseQuery.model.countDocuments(filter).exec();
  }

  filter(extraExcludedFields: string[] = []): this {
    const filterObj: Record<string, unknown> = {
      ...(this.searchQuery as Record<string, unknown>),
    };
    const excluded = new Set([
      ...DEFAULT_EXCLUDED_FIELDS,
      ...extraExcludedFields,
    ]);

    for (const key of excluded) {
      delete filterObj[key];
    }

    for (const key of Object.keys(filterObj)) {
      if (
        filterObj[key] === undefined ||
        filterObj[key] === null ||
        filterObj[key] === ''
      ) {
        delete filterObj[key];
      }
    }

    const jsonString = JSON.stringify(filterObj).replace(
      /"(gt|gte|lt|lte|in|nin|ne)"\s*:/g,
      '"$$$1":',
    );
    const parsedFilter = JSON.parse(jsonString) as Record<string, unknown>;

    if (Object.keys(parsedFilter).length > 0) {
      this.mongooseQuery = this.mongooseQuery.find(parsedFilter);
    }
    return this;
  }

  sort(defaultSort = '-createdAt'): this {
    const sortParam = this.searchQuery.sort;
    if (typeof sortParam === 'string' && sortParam.trim().length > 0) {
      const sortBy = sortParam.split(',').join(' ').trim();
      this.mongooseQuery = this.mongooseQuery.sort(sortBy);
    } else if (defaultSort) {
      this.mongooseQuery = this.mongooseQuery.sort(defaultSort);
    }
    return this;
  }

  fields(): this {
    const fieldsParam = this.searchQuery.fields;
    if (typeof fieldsParam === 'string' && fieldsParam.trim().length > 0) {
      const selectedFields = fieldsParam.split(',').join(' ').trim();
      this.mongooseQuery = this.mongooseQuery.select(selectedFields);
    }
    return this;
  }

  search(searchFields: string[] = ['name', 'description']): this {
    const searchParam = this.searchQuery.search;
    if (
      typeof searchParam === 'string' &&
      searchParam.trim().length > 0 &&
      searchFields.length > 0
    ) {
      const safeTerm = escapeRegex(searchParam.trim());
      this.mongooseQuery = this.mongooseQuery.find({
        $or: searchFields.map((field) => ({
          [field]: { $regex: safeTerm, $options: 'i' },
        })),
      });
    }
    return this;
  }
}
