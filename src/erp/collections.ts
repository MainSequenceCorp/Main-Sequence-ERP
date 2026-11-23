import {
  createHttpResourceAdapter,
  type HttpResourceAdapterOptions,
  type ResourceDiscoveryResponse,
  type ResourceId,
} from "@dev-mainsequence/command-center-sdk/resource";

/** Use for metadata that the owning endpoint declares independent of the list query. */
export function createStaticCollectionAdapter<
  T,
  Id extends ResourceId,
  ListResponse,
  ItemResponse = T,
  CreateInput = unknown,
  UpdateInput = unknown,
>(
  options: HttpResourceAdapterOptions<T, Id, ListResponse, ItemResponse, CreateInput, UpdateInput>,
) {
  const adapter = createHttpResourceAdapter(options);
  const { discover, list } = adapter;
  if (!discover) return adapter;

  let discovery: ResourceDiscoveryResponse | undefined;
  let generation = 0;
  return {
    ...adapter,
    async list(...args: Parameters<typeof list>) {
      try {
        return await list(...args);
      } catch (error) {
        if (!args[0].signal?.aborted) {
          generation += 1;
          discovery = undefined;
        }
        throw error;
      }
    },
    async discover(...args: Parameters<typeof discover>) {
      const signal = args[1]?.signal;
      signal?.throwIfAborted();
      if (discovery) return discovery;
      const current = generation;
      const response = await discover(...args);
      signal?.throwIfAborted();
      if (generation === current && response.bulk_actions.length === 0) discovery = response;
      return response;
    },
  };
}
