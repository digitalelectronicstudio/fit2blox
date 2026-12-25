export type CatalogMatch = {
  id: number;
  name: string;
  creatorName: string;
  price: number;
  thumbnailUrl: string | null;
  keyword: string;
};

export type ScanSuccess = {
  keywords: string[];
  unmatched: string[];
  totalPrice: number;
  items: CatalogMatch[];
};

export type ScanFailure = {
  error: string;
  keywords?: string[];
};
