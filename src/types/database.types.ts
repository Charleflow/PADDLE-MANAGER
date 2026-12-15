
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "booking_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"booking_id": string | null,"created_at": string,"id": number,"payload": NonNullable<Json>,"request_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"booking_id"?: string | null,"created_at"?: string,"id"?: never,"payload"?: NonNullable<Json>,"request_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"booking_id"?: string | null,"created_at"?: string,"id"?: never,"payload"?: NonNullable<Json>,"request_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_events_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "booking_balances"
      referencedColumns: ["booking_id"]
    },{
      foreignKeyName: "booking_events_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_events_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "booking_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_requests": {
                  Row: {
                    "booking_id": string | null,"court_id": string | null,"created_at": string,"created_by": string | null,"customer_id": string,"decided_at": string | null,"decided_by": string | null,"ends_at": string,"expires_at": string | null,"id": string,"notes": string | null,"rejection_reason": string | null,"source": Database["public"]['Enums']["request_source"],"starts_at": string,"status": Database["public"]['Enums']["request_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"court_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"decided_at"?: string | null,"decided_by"?: string | null,"ends_at": string,"expires_at"?: string | null,"id"?: string,"notes"?: string | null,"rejection_reason"?: string | null,"source"?: Database["public"]['Enums']["request_source"],"starts_at": string,"status"?: Database["public"]['Enums']["request_status"],"updated_at"?: string
                  }
                  Update: {
                    "booking_id"?: string | null,"court_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"ends_at"?: string,"expires_at"?: string | null,"id"?: string,"notes"?: string | null,"rejection_reason"?: string | null,"source"?: Database["public"]['Enums']["request_source"],"starts_at"?: string,"status"?: Database["public"]['Enums']["request_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_requests_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "booking_balances"
      referencedColumns: ["booking_id"]
    },{
      foreignKeyName: "booking_requests_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_requests_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_requests_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_requests_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "block_reason": string | null,"cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"court_id": string,"created_at": string,"created_by": string | null,"customer_id": string | null,"deposit_retained": boolean,"ends_at": string,"id": string,"kind": Database["public"]['Enums']["booking_kind"],"notes": string | null,"price_cents": number | null,"request_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["booking_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "block_reason"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"court_id": string,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"deposit_retained"?: boolean,"ends_at": string,"id"?: string,"kind"?: Database["public"]['Enums']["booking_kind"],"notes"?: string | null,"price_cents"?: number | null,"request_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Update: {
                    "block_reason"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"court_id"?: string,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"deposit_retained"?: boolean,"ends_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["booking_kind"],"notes"?: string | null,"price_cents"?: number | null,"request_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_request_fk"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "booking_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"club_settings": {
                  Row: {
                    "close_time": string,"currency": string,"id": number,"name": string,"open_time": string,"request_expiry_hours": number | null,"slot_minutes": number,"time_zone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "close_time"?: string,"currency"?: string,"id"?: number,"name"?: string,"open_time"?: string,"request_expiry_hours"?: number | null,"slot_minutes"?: number,"time_zone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "close_time"?: string,"currency"?: string,"id"?: number,"name"?: string,"open_time"?: string,"request_expiry_hours"?: number | null,"slot_minutes"?: number,"time_zone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"courts": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"full_name": string,"id": string,"notes": string | null,"phone_e164": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name": string,"id"?: string,"notes"?: string | null,"phone_e164"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"notes"?: string | null,"phone_e164"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number,"booking_id": string,"created_at": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"paid_at": string,"recorded_by": string | null,"type": Database["public"]['Enums']["payment_type"],"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"booking_id": string,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_at"?: string,"recorded_by"?: string | null,"type": Database["public"]['Enums']["payment_type"],"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"booking_id"?: string,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_at"?: string,"recorded_by"?: string | null,"type"?: Database["public"]['Enums']["payment_type"],"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "booking_balances"
      referencedColumns: ["booking_id"]
    },{
      foreignKeyName: "payments_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"price_rules": {
                  Row: {
                    "active": boolean,"amount_cents": number,"court_id": string | null,"created_at": string,"from_time": string,"id": string,"label": string | null,"to_time": string,"updated_at": string,"weekday": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount_cents": number,"court_id"?: string | null,"created_at"?: string,"from_time": string,"id"?: string,"label"?: string | null,"to_time": string,"updated_at"?: string,"weekday"?: number | null
                  }
                  Update: {
                    "active"?: boolean,"amount_cents"?: number,"court_id"?: string | null,"created_at"?: string,"from_time"?: string,"id"?: string,"label"?: string | null,"to_time"?: string,"updated_at"?: string,"weekday"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "price_rules_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"full_name": string,"id": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"id": string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"whatsapp_messages": {
                  Row: {
                    "body": string | null,"created_at": string,"customer_id": string | null,"direction": Database["public"]['Enums']["message_direction"],"id": string,"phone_e164": string,"raw": Json | null,"request_id": string | null,"status": string,"template_name": string | null,"wa_message_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"customer_id"?: string | null,"direction": Database["public"]['Enums']["message_direction"],"id"?: string,"phone_e164": string,"raw"?: Json | null,"request_id"?: string | null,"status"?: string,"template_name"?: string | null,"wa_message_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"customer_id"?: string | null,"direction"?: Database["public"]['Enums']["message_direction"],"id"?: string,"phone_e164"?: string,"raw"?: Json | null,"request_id"?: string | null,"status"?: string,"template_name"?: string | null,"wa_message_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "whatsapp_messages_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "whatsapp_messages_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "whatsapp_messages_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "booking_requests"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "booking_balances": {
                  Row: {
                    "balance_cents": number | null,"booking_id": string,"court_id": string,"customer_id": string | null,"ends_at": string,"paid_cents": number | null,"price_cents": number | null,"starts_at": string,"status": Database["public"]['Enums']["booking_status"]
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "bookings_court_id_fkey"
      columns: ["court_id"]
isOneToOne: false
      referencedRelation: "courts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_summaries": {
                  Row: {
                    "bookings_count": number | null,"cancelled_count": number | null,"created_at": string,"due_cents": number | null,"email": string | null,"full_name": string,"id": string,"last_played_at": string | null,"next_booking_at": string | null,"no_show_count": number | null,"notes": string | null,"paid_cents": number | null,"pending_requests": number | null,"phone_e164": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "approve_request":
{ Args: { "p_court_id"?: string,"p_notes"?: string,"p_price_cents"?: number,"p_request_id": string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancel_booking":
{ Args: { "p_booking_id": string,"p_reason"?: string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_block":
{ Args: { "p_court_id": string,"p_ends_at": string,"p_reason"?: string,"p_starts_at": string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_blocks":
{ Args: { "p_court_ids": (string)[],"p_ends_at": string,"p_reason"?: string,"p_starts_at": string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: false
        isSetofReturn: true
      } },
"create_booking":
{ Args: { "p_court_id": string,"p_customer_id": string,"p_ends_at": string,"p_notes"?: string,"p_price_cents"?: number,"p_starts_at": string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"expire_requests":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"occupancy_stats":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "available_minutes": number,"blocked_minutes": number,"booked_minutes": number,"court_id": string,"court_name": string,"day": string
            }[]
                           },
"price_matrix":
{ Args: Record<PropertyKey, never>; Returns: {
              "amount_cents": number,"court_id": string,"start_time": string,"weekday": number
            }[]
                           },
"quote_price":
{ Args: { "p_court_id": string,"p_starts_at": string }; Returns: number
                           },
"record_payment":
{ Args: { "p_amount_cents": number,"p_booking_id": string,"p_method": Database["public"]['Enums']["payment_method"],"p_notes"?: string,"p_type": Database["public"]['Enums']["payment_type"] }; Returns: {
              "amount_cents": number,
"booking_id": string,
"created_at": string,
"id": string,
"method": Database["public"]['Enums']["payment_method"],
"notes": string | null,
"paid_at": string,
"recorded_by": string | null,
"type": Database["public"]['Enums']["payment_type"],
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: true
        isSetofReturn: false
      } },
"reject_request":
{ Args: { "p_reason"?: string,"p_request_id": string }; Returns: {
              "booking_id": string | null,
"court_id": string | null,
"created_at": string,
"created_by": string | null,
"customer_id": string,
"decided_at": string | null,
"decided_by": string | null,
"ends_at": string,
"expires_at": string | null,
"id": string,
"notes": string | null,
"rejection_reason": string | null,
"source": Database["public"]['Enums']["request_source"],
"starts_at": string,
"status": Database["public"]['Enums']["request_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "booking_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"revenue_stats":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string,"income_cents": number,"method": Database["public"]['Enums']["payment_method"],"refunds_cents": number
            }[]
                           },
"set_attendance":
{ Args: { "p_booking_id": string,"p_status": Database["public"]['Enums']["booking_status"] }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_deposit_retained":
{ Args: { "p_booking_id": string,"p_retained": boolean }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_booking":
{ Args: { "p_booking_id": string,"p_court_id": string,"p_ends_at": string,"p_notes": string,"p_price_cents": number,"p_starts_at": string }; Returns: {
              "block_reason": string | null,
"cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"court_id": string,
"created_at": string,
"created_by": string | null,
"customer_id": string | null,
"deposit_retained": boolean,
"ends_at": string,
"id": string,
"kind": Database["public"]['Enums']["booking_kind"],
"notes": string | null,
"price_cents": number | null,
"request_id": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["booking_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"void_payment":
{ Args: { "p_payment_id": string,"p_reason"?: string }; Returns: {
              "amount_cents": number,
"booking_id": string,
"created_at": string,
"id": string,
"method": Database["public"]['Enums']["payment_method"],
"notes": string | null,
"paid_at": string,
"recorded_by": string | null,
"type": Database["public"]['Enums']["payment_type"],
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "app_role": "owner"|"admin"|"staff","booking_kind": "reservation"|"block","booking_status": "confirmed"|"cancelled"|"completed"|"no_show","message_direction": "inbound"|"outbound","payment_method": "cash"|"transfer"|"mercado_pago"|"card"|"other","payment_type": "deposit"|"balance"|"refund","request_source": "whatsapp"|"phone"|"in_person"|"manual","request_status": "pending"|"approved"|"rejected"|"expired"|"withdrawn"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["owner", "admin", "staff"],"booking_kind": ["reservation", "block"],"booking_status": ["confirmed", "cancelled", "completed", "no_show"],"message_direction": ["inbound", "outbound"],"payment_method": ["cash", "transfer", "mercado_pago", "card", "other"],"payment_type": ["deposit", "balance", "refund"],"request_source": ["whatsapp", "phone", "in_person", "manual"],"request_status": ["pending", "approved", "rejected", "expired", "withdrawn"]
          }
        }
} as const
