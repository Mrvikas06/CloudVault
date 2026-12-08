import { type SearchQueryInput, type SearchResponse } from '@cloudvault/shared';
import { toFileItem } from '../files/file.repository.js';
import { toFolderItem } from '../folders/folder.repository.js';
import { type SearchRepository } from './search.repository.js';

export interface SearchServiceDeps {
  searchRepo: SearchRepository;
}

export function createSearchService({ searchRepo }: SearchServiceDeps) {
  return {
    async search(userId: string, query: SearchQueryInput): Promise<SearchResponse> {
      const params = {
        ownerId: userId,
        q: query.q || undefined,
        type: query.type ?? 'all',
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
        limit: query.limit ?? 50,
      };

      const [fileRecords, folderRecords] = await Promise.all([
        searchRepo.searchFiles(params),
        params.type === 'all' ? searchRepo.searchFolders(params) : Promise.resolve([]),
      ]);

      return {
        folders: folderRecords.map(toFolderItem),
        files: fileRecords.map(toFileItem),
      };
    },
  };
}

export type SearchService = ReturnType<typeof createSearchService>;
