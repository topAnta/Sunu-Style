export type Category = { id: string; name_fr: string; name_wo: string | null; slug: string }
export type Product = {
  id: string; seller_id: string; category_id: string; name_fr: string; name_wo: string | null
  description_fr: string; description_wo: string | null; translation_status: 'not_started' | 'needs_review' | 'verified'
  price_xof: number; status: 'draft' | 'pending' | 'published' | 'rejected'; created_at: string
  seller?: { display_name: string; whatsapp_number: string | null }
  images?: { storage_path: string; alt_text: string | null }[]
}
