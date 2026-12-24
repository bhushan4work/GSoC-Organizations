import { expect, it } from 'vitest';
import openapi from '../../public/api/openapi.json';
import { directoryJson } from '../../src/lib/directory-data.server';
import type { ComparisonOrganization } from '../../src/types';

it('documents every field in the published organization summaries and repository records', () => {
  const organizations = JSON.parse(directoryJson) as ComparisonOrganization[];
  const schemas = openapi.components.schemas;
  const groups = [
    { records: organizations, schema: schemas.Organization },
    {
      records: organizations.map((org) => org.repository),
      schema: schemas.RepositoryEntry,
    },
    {
      records: organizations.flatMap((org) => org.repository.repositories),
      schema: schemas.Repository,
    },
  ];

  for (const { records, schema } of groups) {
    for (const record of records) {
      const keys = Object.keys(record);
      expect(keys).toEqual(expect.arrayContaining(schema.required));
      for (const key of keys) {
        expect(schema.properties).toHaveProperty(key);
      }
    }
  }
});
