export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      affarsplan_grupp: {
        Row: {
          created_at: string
          tillagd_av: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          tillagd_av?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          tillagd_av?: string | null
          user_id?: string
        }
        Relationships: []
      }
      affarsplan_text: {
        Row: {
          ar: number
          created_at: string
          text: string
          updated_at: string
          uppdaterad_av: string | null
          version_etikett: string | null
        }
        Insert: {
          ar: number
          created_at?: string
          text: string
          updated_at?: string
          uppdaterad_av?: string | null
          version_etikett?: string | null
        }
        Update: {
          ar?: number
          created_at?: string
          text?: string
          updated_at?: string
          uppdaterad_av?: string | null
          version_etikett?: string | null
        }
        Relationships: []
      }
      affarsplansmal: {
        Row: {
          affarsplan_text: string | null
          ar: number
          beskrivning: string | null
          created_at: string
          id: string
          indikatorer: string | null
          malomrade_id: string | null
          sortering: number
          titel: string
          updated_at: string
        }
        Insert: {
          affarsplan_text?: string | null
          ar: number
          beskrivning?: string | null
          created_at?: string
          id?: string
          indikatorer?: string | null
          malomrade_id?: string | null
          sortering?: number
          titel: string
          updated_at?: string
        }
        Update: {
          affarsplan_text?: string | null
          ar?: number
          beskrivning?: string | null
          created_at?: string
          id?: string
          indikatorer?: string | null
          malomrade_id?: string | null
          sortering?: number
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affarsplansmal_malomrade_id_fkey"
            columns: ["malomrade_id"]
            isOneToOne: false
            referencedRelation: "malomrade"
            referencedColumns: ["id"]
          },
        ]
      }
      aktivitet: {
        Row: {
          ansvarig: string | null
          ansvarig_user_id: string | null
          anteckning: string | null
          beskrivning: string | null
          created_at: string
          deadline: string | null
          hela_teamet: boolean
          id: string
          mal_id: string
          medverkande_user_ids: string[]
          status: Database["public"]["Enums"]["aktivitet_status"]
          titel: string
          updated_at: string
        }
        Insert: {
          ansvarig?: string | null
          ansvarig_user_id?: string | null
          anteckning?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          hela_teamet?: boolean
          id?: string
          mal_id: string
          medverkande_user_ids?: string[]
          status?: Database["public"]["Enums"]["aktivitet_status"]
          titel: string
          updated_at?: string
        }
        Update: {
          ansvarig?: string | null
          ansvarig_user_id?: string | null
          anteckning?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          hela_teamet?: boolean
          id?: string
          mal_id?: string
          medverkande_user_ids?: string[]
          status?: Database["public"]["Enums"]["aktivitet_status"]
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aktivitet_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      cron_nyckel: {
        Row: {
          namn: string
          nyckel: string
        }
        Insert: {
          namn: string
          nyckel?: string
        }
        Update: {
          namn?: string
          nyckel?: string
        }
        Relationships: []
      }
      delomrade: {
        Row: {
          ansvarig_user_id: string | null
          created_at: string
          enhet_id: string
          id: string
          namn: string
          skapad_av: string | null
          updated_at: string
        }
        Insert: {
          ansvarig_user_id?: string | null
          created_at?: string
          enhet_id: string
          id?: string
          namn: string
          skapad_av?: string | null
          updated_at?: string
        }
        Update: {
          ansvarig_user_id?: string | null
          created_at?: string
          enhet_id?: string
          id?: string
          namn?: string
          skapad_av?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delomrade_ansvarig_user_id_fkey"
            columns: ["ansvarig_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delomrade_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      do_board: {
        Row: {
          ar_standard: boolean
          created_at: string
          enhet_id: string | null
          farg: string | null
          hela_teamet: boolean
          id: string
          namn: string
          senaste_mote_at: string | null
          sortering: number
          updated_at: string
          user_id: string
        }
        Insert: {
          ar_standard?: boolean
          created_at?: string
          enhet_id?: string | null
          farg?: string | null
          hela_teamet?: boolean
          id?: string
          namn: string
          senaste_mote_at?: string | null
          sortering?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ar_standard?: boolean
          created_at?: string
          enhet_id?: string | null
          farg?: string | null
          hela_teamet?: boolean
          id?: string
          namn?: string
          senaste_mote_at?: string | null
          sortering?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_board_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      do_board_deltagare: {
        Row: {
          board_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          board_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          board_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_board_deltagare_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "do_board"
            referencedColumns: ["id"]
          },
        ]
      }
      do_board_favorit: {
        Row: {
          board_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          board_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          board_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_board_favorit_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "do_board"
            referencedColumns: ["id"]
          },
        ]
      }
      do_checkpunkt: {
        Row: {
          created_at: string
          id: string
          klar: boolean
          kort_id: string
          sortering: number
          text: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          klar?: boolean
          kort_id: string
          sortering?: number
          text: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          klar?: boolean
          kort_id?: string
          sortering?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_checkpunkt_kort_id_fkey"
            columns: ["kort_id"]
            isOneToOne: false
            referencedRelation: "do_kort"
            referencedColumns: ["id"]
          },
        ]
      }
      do_kolumn: {
        Row: {
          ar_klar: boolean
          board_id: string | null
          created_at: string
          id: string
          namn: string
          sortering: number
          updated_at: string
          user_id: string
        }
        Insert: {
          ar_klar?: boolean
          board_id?: string | null
          created_at?: string
          id?: string
          namn: string
          sortering?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ar_klar?: boolean
          board_id?: string | null
          created_at?: string
          id?: string
          namn?: string
          sortering?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_kolumn_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "do_board"
            referencedColumns: ["id"]
          },
        ]
      }
      do_kort: {
        Row: {
          auto_nyckel: string | null
          beskrivning: string | null
          created_at: string
          deadline: string | null
          id: string
          kalla: string
          kategori: string | null
          klar_at: string | null
          kolumn_id: string
          lank_id: string | null
          lank_typ: string | null
          prioritet: number
          skapad_at_pipen: boolean
          sortering: number
          tilldelad_user_id: string | null
          titel: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auto_nyckel?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          kalla?: string
          kategori?: string | null
          klar_at?: string | null
          kolumn_id: string
          lank_id?: string | null
          lank_typ?: string | null
          prioritet?: number
          skapad_at_pipen?: boolean
          sortering?: number
          tilldelad_user_id?: string | null
          titel: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_nyckel?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          kalla?: string
          kategori?: string | null
          klar_at?: string | null
          kolumn_id?: string
          lank_id?: string | null
          lank_typ?: string | null
          prioritet?: number
          skapad_at_pipen?: boolean
          sortering?: number
          tilldelad_user_id?: string | null
          titel?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_kort_kolumn_id_fkey"
            columns: ["kolumn_id"]
            isOneToOne: false
            referencedRelation: "do_kolumn"
            referencedColumns: ["id"]
          },
        ]
      }
      do_kort_kommentar: {
        Row: {
          created_at: string
          forfattare_namn: string | null
          id: string
          kort_id: string
          text: string
          user_id: string
        }
        Insert: {
          created_at?: string
          forfattare_namn?: string | null
          id?: string
          kort_id: string
          text: string
          user_id?: string
        }
        Update: {
          created_at?: string
          forfattare_namn?: string | null
          id?: string
          kort_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "do_kort_kommentar_kort_id_fkey"
            columns: ["kort_id"]
            isOneToOne: false
            referencedRelation: "do_kort"
            referencedColumns: ["id"]
          },
        ]
      }
      ekonomikommentar: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string
          id: string
          klarmarkerad_at: string | null
          klarmarkerad_av: string | null
          kommentar: string | null
          period: Database["public"]["Enums"]["period_typ"]
          skapad_av: string | null
          updated_at: string
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id: string
          id?: string
          klarmarkerad_at?: string | null
          klarmarkerad_av?: string | null
          kommentar?: string | null
          period: Database["public"]["Enums"]["period_typ"]
          skapad_av?: string | null
          updated_at?: string
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string
          id?: string
          klarmarkerad_at?: string | null
          klarmarkerad_av?: string | null
          kommentar?: string | null
          period?: Database["public"]["Enums"]["period_typ"]
          skapad_av?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ekonomikommentar_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      enhet_behorighet: {
        Row: {
          created_at: string
          enhet_id: string
          huvudansvarig: boolean
          id: string
          kan_internkontroll: boolean
          kan_redigera_mal: boolean
          kan_se_hela_org: boolean
          roll: string
          user_id: string
        }
        Insert: {
          created_at?: string
          enhet_id: string
          huvudansvarig?: boolean
          id?: string
          kan_internkontroll?: boolean
          kan_redigera_mal?: boolean
          kan_se_hela_org?: boolean
          roll?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enhet_id?: string
          huvudansvarig?: boolean
          id?: string
          kan_internkontroll?: boolean
          kan_redigera_mal?: boolean
          kan_se_hela_org?: boolean
          roll?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enhet_behorighet_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      enhet_framtidsbild: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string
          id: string
          text: string | null
          updated_at: string
          uppdaterad_av: string | null
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id: string
          id?: string
          text?: string | null
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string
          id?: string
          text?: string | null
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enhet_framtidsbild_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      enhet_omradesprofil: {
        Row: {
          befolkning: number | null
          energi_kwh_m2: number | null
          enhet_id: string
          id: string
          kalla: string | null
          klimatrisk: number | null
          lagenheter: number | null
          medelinkomst_kr: number | null
          omflyttning_pct: number | null
          omradesnamn: string
          uppdaterad: string | null
          utsatthet: string | null
        }
        Insert: {
          befolkning?: number | null
          energi_kwh_m2?: number | null
          enhet_id: string
          id?: string
          kalla?: string | null
          klimatrisk?: number | null
          lagenheter?: number | null
          medelinkomst_kr?: number | null
          omflyttning_pct?: number | null
          omradesnamn: string
          uppdaterad?: string | null
          utsatthet?: string | null
        }
        Update: {
          befolkning?: number | null
          energi_kwh_m2?: number | null
          enhet_id?: string
          id?: string
          kalla?: string | null
          klimatrisk?: number | null
          lagenheter?: number | null
          medelinkomst_kr?: number | null
          omflyttning_pct?: number | null
          omradesnamn?: string
          uppdaterad?: string | null
          utsatthet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enhet_omradesprofil_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: true
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      enhet_uppfoljning: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string
          id: string
          inskickad_at: string | null
          inskickad_av: string | null
          overgripande_ekonomi_klarmarkerad_at: string | null
          overgripande_ekonomi_klarmarkerad_av: string | null
          overgripande_ekonomi_kommentar: string | null
          overgripande_klarmarkerad_at: string | null
          overgripande_klarmarkerad_av: string | null
          overgripande_kommentar: string | null
          period: Database["public"]["Enums"]["period_typ"]
          updated_at: string
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id: string
          id?: string
          inskickad_at?: string | null
          inskickad_av?: string | null
          overgripande_ekonomi_klarmarkerad_at?: string | null
          overgripande_ekonomi_klarmarkerad_av?: string | null
          overgripande_ekonomi_kommentar?: string | null
          overgripande_klarmarkerad_at?: string | null
          overgripande_klarmarkerad_av?: string | null
          overgripande_kommentar?: string | null
          period: Database["public"]["Enums"]["period_typ"]
          updated_at?: string
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string
          id?: string
          inskickad_at?: string | null
          inskickad_av?: string | null
          overgripande_ekonomi_klarmarkerad_at?: string | null
          overgripande_ekonomi_klarmarkerad_av?: string | null
          overgripande_ekonomi_kommentar?: string | null
          overgripande_klarmarkerad_at?: string | null
          overgripande_klarmarkerad_av?: string | null
          overgripande_kommentar?: string | null
          period?: Database["public"]["Enums"]["period_typ"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enhet_uppfoljning_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      enhetsgranskning: {
        Row: {
          anteckning: string
          ar: number
          arbetsstatus: string
          enhet_id: string
          perspektiv: Json
          samordnare_id: string | null
          updated_at: string
          updated_by: string
          utkast: string
        }
        Insert: {
          anteckning?: string
          ar: number
          arbetsstatus?: string
          enhet_id: string
          perspektiv?: Json
          samordnare_id?: string | null
          updated_at?: string
          updated_by?: string
          utkast?: string
        }
        Update: {
          anteckning?: string
          ar?: number
          arbetsstatus?: string
          enhet_id?: string
          perspektiv?: Json
          samordnare_id?: string | null
          updated_at?: string
          updated_by?: string
          utkast?: string
        }
        Relationships: [
          {
            foreignKeyName: "enhetsgranskning_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enhetsgranskning_samordnare_id_fkey"
            columns: ["samordnare_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      enhetsgranskning_ai_stopp: {
        Row: {
          created_at: string
          meddelande: string
          nyckel: string
          status: number
        }
        Insert: {
          created_at?: string
          meddelande: string
          nyckel: string
          status: number
        }
        Update: {
          created_at?: string
          meddelande?: string
          nyckel?: string
          status?: number
        }
        Relationships: []
      }
      enhetsgranskning_kommentar: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string
          forfattare_id: string
          id: string
          meddelande: string
          perspektiv: string
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id: string
          forfattare_id?: string
          id?: string
          meddelande: string
          perspektiv: string
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string
          forfattare_id?: string
          id?: string
          meddelande?: string
          perspektiv?: string
        }
        Relationships: [
          {
            foreignKeyName: "enhetsgranskning_kommentar_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enhetsgranskning_kommentar_forfattare_id_fkey"
            columns: ["forfattare_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      enhetsgranskning_meddelande: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string
          forfattare_id: string
          id: string
          meddelande: string
          typ: string
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id: string
          forfattare_id?: string
          id?: string
          meddelande: string
          typ: string
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string
          forfattare_id?: string
          id?: string
          meddelande?: string
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "enhetsgranskning_meddelande_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      hallbarhet_ansvar: {
        Row: {
          created_at: string
          id: string
          namn: string
          nr: number
        }
        Insert: {
          created_at?: string
          id?: string
          namn: string
          nr: number
        }
        Update: {
          created_at?: string
          id?: string
          namn?: string
          nr?: number
        }
        Relationships: []
      }
      hallbarhet_ansvar_enhet: {
        Row: {
          ansvar_id: string
          enhet_id: string
          typ: string
        }
        Insert: {
          ansvar_id: string
          enhet_id: string
          typ: string
        }
        Update: {
          ansvar_id?: string
          enhet_id?: string
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "hallbarhet_ansvar_enhet_ansvar_id_fkey"
            columns: ["ansvar_id"]
            isOneToOne: false
            referencedRelation: "hallbarhet_ansvar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallbarhet_ansvar_enhet_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      hallbarhets_datakalla: {
        Row: {
          created_at: string
          id: string
          intervall: string | null
          namn: string
          nasta_uppdatering: string | null
          period_i_datan: string | null
          senast_uppdaterad: string | null
          sortering: number
          updated_at: string
          uppdateras_hur: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          intervall?: string | null
          namn: string
          nasta_uppdatering?: string | null
          period_i_datan?: string | null
          senast_uppdaterad?: string | null
          sortering?: number
          updated_at?: string
          uppdateras_hur?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          intervall?: string | null
          namn?: string
          nasta_uppdatering?: string | null
          period_i_datan?: string | null
          senast_uppdaterad?: string | null
          sortering?: number
          updated_at?: string
          uppdateras_hur?: string | null
        }
        Relationships: []
      }
      hallbarhets_kommentar: {
        Row: {
          ar: number
          created_at: string
          id: string
          kpi_id: string
          period: string
          skriven_av: string | null
          text: string
          updated_at: string
        }
        Insert: {
          ar: number
          created_at?: string
          id?: string
          kpi_id: string
          period: string
          skriven_av?: string | null
          text: string
          updated_at?: string
        }
        Update: {
          ar?: number
          created_at?: string
          id?: string
          kpi_id?: string
          period?: string
          skriven_av?: string | null
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hallbarhets_kommentar_kpi_id_fkey"
            columns: ["kpi_id"]
            isOneToOne: false
            referencedRelation: "hallbarhets_kpi"
            referencedColumns: ["id"]
          },
        ]
      }
      hallbarhets_kpi: {
        Row: {
          agare: string | null
          ar_malmatt: boolean
          benchmark: string | null
          datakalla: string | null
          datakalla_id: string | null
          delmal_2030: number | null
          delmal_2035: number | null
          enhet_for_varde: string | null
          enkat_nyckel: string | null
          frekvens: string | null
          id: string
          kalla_detalj: string | null
          kommentar: string | null
          mal_2045: number | null
          matt_typ: string | null
          mognad: string
          niva: string
          omrade_id: string
          riktning: string
          sortering: number
          text: string
          utgangsvarde: string | null
          utgangsvarde_datum: string | null
        }
        Insert: {
          agare?: string | null
          ar_malmatt?: boolean
          benchmark?: string | null
          datakalla?: string | null
          datakalla_id?: string | null
          delmal_2030?: number | null
          delmal_2035?: number | null
          enhet_for_varde?: string | null
          enkat_nyckel?: string | null
          frekvens?: string | null
          id?: string
          kalla_detalj?: string | null
          kommentar?: string | null
          mal_2045?: number | null
          matt_typ?: string | null
          mognad?: string
          niva: string
          omrade_id: string
          riktning?: string
          sortering?: number
          text: string
          utgangsvarde?: string | null
          utgangsvarde_datum?: string | null
        }
        Update: {
          agare?: string | null
          ar_malmatt?: boolean
          benchmark?: string | null
          datakalla?: string | null
          datakalla_id?: string | null
          delmal_2030?: number | null
          delmal_2035?: number | null
          enhet_for_varde?: string | null
          enkat_nyckel?: string | null
          frekvens?: string | null
          id?: string
          kalla_detalj?: string | null
          kommentar?: string | null
          mal_2045?: number | null
          matt_typ?: string | null
          mognad?: string
          niva?: string
          omrade_id?: string
          riktning?: string
          sortering?: number
          text?: string
          utgangsvarde?: string | null
          utgangsvarde_datum?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hallbarhets_kpi_datakalla_id_fkey"
            columns: ["datakalla_id"]
            isOneToOne: false
            referencedRelation: "hallbarhets_datakalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallbarhets_kpi_omrade_id_fkey"
            columns: ["omrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
        ]
      }
      hallbarhets_kpi_varde: {
        Row: {
          antal_svar: number | null
          ar: number
          benchmark: number | null
          created_at: string
          enhet_id: string | null
          grupp: string | null
          id: string
          kalla: string
          kommentar: string | null
          kpi_id: string
          niva: string
          period: string | null
          period_slut: string | null
          registrerad_av: string | null
          updated_at: string
          varde: number
        }
        Insert: {
          antal_svar?: number | null
          ar: number
          benchmark?: number | null
          created_at?: string
          enhet_id?: string | null
          grupp?: string | null
          id?: string
          kalla: string
          kommentar?: string | null
          kpi_id: string
          niva: string
          period?: string | null
          period_slut?: string | null
          registrerad_av?: string | null
          updated_at?: string
          varde: number
        }
        Update: {
          antal_svar?: number | null
          ar?: number
          benchmark?: number | null
          created_at?: string
          enhet_id?: string | null
          grupp?: string | null
          id?: string
          kalla?: string
          kommentar?: string | null
          kpi_id?: string
          niva?: string
          period?: string | null
          period_slut?: string | null
          registrerad_av?: string | null
          updated_at?: string
          varde?: number
        }
        Relationships: [
          {
            foreignKeyName: "hallbarhets_kpi_varde_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallbarhets_kpi_varde_kpi_id_fkey"
            columns: ["kpi_id"]
            isOneToOne: false
            referencedRelation: "hallbarhets_kpi"
            referencedColumns: ["id"]
          },
        ]
      }
      hallbarhetsomrade: {
        Row: {
          aktiv: boolean
          beskrivning: string | null
          created_at: string
          id: string
          mal_2045: string | null
          malbild: string | null
          namn: string
          nyckel: string
          sortering: number
          spar: string
          updated_at: string
        }
        Insert: {
          aktiv?: boolean
          beskrivning?: string | null
          created_at?: string
          id?: string
          mal_2045?: string | null
          malbild?: string | null
          namn: string
          nyckel: string
          sortering?: number
          spar: string
          updated_at?: string
        }
        Update: {
          aktiv?: boolean
          beskrivning?: string | null
          created_at?: string
          id?: string
          mal_2045?: string | null
          malbild?: string | null
          namn?: string
          nyckel?: string
          sortering?: number
          spar?: string
          updated_at?: string
        }
        Relationships: []
      }
      handelselogg: {
        Row: {
          actor_id: string | null
          actor_namn: string | null
          efter: Json | null
          enhet_id: string | null
          enhet_namn: string | null
          falt: string[]
          fore: Json | null
          handelse: string
          id: string
          kalla: string
          objekt_id: string
          objekt_namn: string
          tabell: string
          tid: string
          transaktion: string
          visa_som_id: string | null
          visa_som_namn: string | null
        }
        Insert: {
          actor_id?: string | null
          actor_namn?: string | null
          efter?: Json | null
          enhet_id?: string | null
          enhet_namn?: string | null
          falt?: string[]
          fore?: Json | null
          handelse: string
          id?: string
          kalla: string
          objekt_id: string
          objekt_namn: string
          tabell: string
          tid?: string
          transaktion?: string
          visa_som_id?: string | null
          visa_som_namn?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_namn?: string | null
          efter?: Json | null
          enhet_id?: string | null
          enhet_namn?: string | null
          falt?: string[]
          fore?: Json | null
          handelse?: string
          id?: string
          kalla?: string
          objekt_id?: string
          objekt_namn?: string
          tabell?: string
          tid?: string
          transaktion?: string
          visa_som_id?: string | null
          visa_som_namn?: string | null
        }
        Relationships: []
      }
      ik_arsavslut: {
        Row: {
          analys_skapad_at: string | null
          analys_skapad_av: string | null
          analys_text: string | null
          ar: number
          atgarder_overforda_antal: number | null
          atgarder_overforda_at: string | null
          created_at: string
          godkand_at: string | null
          godkand_av: string | null
          godkand_av_namn: string | null
          godkand_kommentar: string | null
          updated_at: string
        }
        Insert: {
          analys_skapad_at?: string | null
          analys_skapad_av?: string | null
          analys_text?: string | null
          ar: number
          atgarder_overforda_antal?: number | null
          atgarder_overforda_at?: string | null
          created_at?: string
          godkand_at?: string | null
          godkand_av?: string | null
          godkand_av_namn?: string | null
          godkand_kommentar?: string | null
          updated_at?: string
        }
        Update: {
          analys_skapad_at?: string | null
          analys_skapad_av?: string | null
          analys_text?: string | null
          ar?: number
          atgarder_overforda_antal?: number | null
          atgarder_overforda_at?: string | null
          created_at?: string
          godkand_at?: string | null
          godkand_av?: string | null
          godkand_av_namn?: string | null
          godkand_kommentar?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      inskick_paminnelse: {
        Row: {
          antal_mottagare: number
          ar: number
          created_at: string
          enhet_id: string
          id: string
          skickad_av: string
        }
        Insert: {
          antal_mottagare: number
          ar: number
          created_at?: string
          enhet_id: string
          id?: string
          skickad_av: string
        }
        Update: {
          antal_mottagare?: number
          ar?: number
          created_at?: string
          enhet_id?: string
          id?: string
          skickad_av?: string
        }
        Relationships: [
          {
            foreignKeyName: "inskick_paminnelse_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      internkontrollplan: {
        Row: {
          ar: number
          beskrivning: string | null
          beslutad_at: string | null
          beslutad_av: string | null
          beslutskommentar: string | null
          created_at: string
          enhet_id: string
          id: string
          skapad_av: string | null
          status: Database["public"]["Enums"]["internkontrollplan_status"]
          titel: string
          updated_at: string
        }
        Insert: {
          ar: number
          beskrivning?: string | null
          beslutad_at?: string | null
          beslutad_av?: string | null
          beslutskommentar?: string | null
          created_at?: string
          enhet_id: string
          id?: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["internkontrollplan_status"]
          titel?: string
          updated_at?: string
        }
        Update: {
          ar?: number
          beskrivning?: string | null
          beslutad_at?: string | null
          beslutad_av?: string | null
          beslutskommentar?: string | null
          created_at?: string
          enhet_id?: string
          id?: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["internkontrollplan_status"]
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internkontrollplan_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      kontrollanteckning: {
        Row: {
          created_at: string
          id: string
          kontrollmoment_id: string
          text: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kontrollmoment_id: string
          text: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kontrollmoment_id?: string
          text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kontrollanteckning_kontrollmoment_id_fkey"
            columns: ["kontrollmoment_id"]
            isOneToOne: false
            referencedRelation: "kontrollmoment"
            referencedColumns: ["id"]
          },
        ]
      }
      kontrollbilaga: {
        Row: {
          beskrivning: string | null
          created_at: string
          filnamn: string
          id: string
          kontrollmoment_id: string
          mime_typ: string | null
          storage_path: string
          storlek: number | null
          uppladdad_av: string | null
          uppladdad_av_namn: string | null
          utforande_id: string | null
        }
        Insert: {
          beskrivning?: string | null
          created_at?: string
          filnamn: string
          id?: string
          kontrollmoment_id: string
          mime_typ?: string | null
          storage_path: string
          storlek?: number | null
          uppladdad_av?: string | null
          uppladdad_av_namn?: string | null
          utforande_id?: string | null
        }
        Update: {
          beskrivning?: string | null
          created_at?: string
          filnamn?: string
          id?: string
          kontrollmoment_id?: string
          mime_typ?: string | null
          storage_path?: string
          storlek?: number | null
          uppladdad_av?: string | null
          uppladdad_av_namn?: string | null
          utforande_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kontrollbilaga_kontrollmoment_id_fkey"
            columns: ["kontrollmoment_id"]
            isOneToOne: false
            referencedRelation: "kontrollmoment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kontrollbilaga_utforande_id_fkey"
            columns: ["utforande_id"]
            isOneToOne: false
            referencedRelation: "kontrollutforande"
            referencedColumns: ["id"]
          },
        ]
      }
      kontrollmoment: {
        Row: {
          ansvarig: string | null
          beskrivning: string | null
          created_at: string
          frekvens: Database["public"]["Enums"]["kontrollmoment_frekvens"]
          id: string
          kalla: string | null
          kommentarsmall: string | null
          metod: string | null
          namn: string
          nasta_deadline: string | null
          risk_id: string
          skapad_av: string | null
          status: Database["public"]["Enums"]["kontrollmoment_status"]
          updated_at: string
          urvalsbeskrivning: string | null
        }
        Insert: {
          ansvarig?: string | null
          beskrivning?: string | null
          created_at?: string
          frekvens?: Database["public"]["Enums"]["kontrollmoment_frekvens"]
          id?: string
          kalla?: string | null
          kommentarsmall?: string | null
          metod?: string | null
          namn: string
          nasta_deadline?: string | null
          risk_id: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["kontrollmoment_status"]
          updated_at?: string
          urvalsbeskrivning?: string | null
        }
        Update: {
          ansvarig?: string | null
          beskrivning?: string | null
          created_at?: string
          frekvens?: Database["public"]["Enums"]["kontrollmoment_frekvens"]
          id?: string
          kalla?: string | null
          kommentarsmall?: string | null
          metod?: string | null
          namn?: string
          nasta_deadline?: string | null
          risk_id?: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["kontrollmoment_status"]
          updated_at?: string
          urvalsbeskrivning?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kontrollmoment_risk_id_fkey"
            columns: ["risk_id"]
            isOneToOne: false
            referencedRelation: "risk"
            referencedColumns: ["id"]
          },
        ]
      }
      kontrollutforande: {
        Row: {
          avvikelse: boolean
          avvikelsebeskrivning: string | null
          bedomning: string
          created_at: string
          id: string
          klar: boolean
          kommentar: string | null
          kontrollmoment_id: string
          period: string | null
          updated_at: string
          urval: string | null
          utford_av: string | null
          utford_av_namn: string | null
          utford_datum: string
        }
        Insert: {
          avvikelse?: boolean
          avvikelsebeskrivning?: string | null
          bedomning?: string
          created_at?: string
          id?: string
          klar?: boolean
          kommentar?: string | null
          kontrollmoment_id: string
          period?: string | null
          updated_at?: string
          urval?: string | null
          utford_av?: string | null
          utford_av_namn?: string | null
          utford_datum?: string
        }
        Update: {
          avvikelse?: boolean
          avvikelsebeskrivning?: string | null
          bedomning?: string
          created_at?: string
          id?: string
          klar?: boolean
          kommentar?: string | null
          kontrollmoment_id?: string
          period?: string | null
          updated_at?: string
          urval?: string | null
          utford_av?: string | null
          utford_av_namn?: string | null
          utford_datum?: string
        }
        Relationships: [
          {
            foreignKeyName: "kontrollutforande_kontrollmoment_id_fkey"
            columns: ["kontrollmoment_id"]
            isOneToOne: false
            referencedRelation: "kontrollmoment"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_ansvarig: {
        Row: {
          created_at: string
          huvudansvarig: boolean
          id: string
          mal_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          huvudansvarig?: boolean
          id?: string
          mal_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          huvudansvarig?: boolean
          id?: string
          mal_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_ansvarig_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_bilaga: {
        Row: {
          beskrivning: string | null
          created_at: string
          filnamn: string
          id: string
          mal_id: string
          mime_typ: string | null
          storage_path: string
          storlek: number | null
          uppladdad_av: string | null
          uppladdad_av_namn: string | null
        }
        Insert: {
          beskrivning?: string | null
          created_at?: string
          filnamn: string
          id?: string
          mal_id: string
          mime_typ?: string | null
          storage_path: string
          storlek?: number | null
          uppladdad_av?: string | null
          uppladdad_av_namn?: string | null
        }
        Update: {
          beskrivning?: string | null
          created_at?: string
          filnamn?: string
          id?: string
          mal_id?: string
          mime_typ?: string | null
          storage_path?: string
          storlek?: number | null
          uppladdad_av?: string | null
          uppladdad_av_namn?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mal_bilaga_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_granskare: {
        Row: {
          granskare_id: string
          mal_id: string
          satt_av: string
          updated_at: string
        }
        Insert: {
          granskare_id: string
          mal_id: string
          satt_av?: string
          updated_at?: string
        }
        Update: {
          granskare_id?: string
          mal_id?: string
          satt_av?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_granskare_granskare_id_fkey"
            columns: ["granskare_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_granskare_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: true
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_granskare_satt_av_fkey"
            columns: ["satt_av"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_granskningsunderlag: {
        Row: {
          created_at: string
          mal_id: string
          underlag: Json
        }
        Insert: {
          created_at?: string
          mal_id: string
          underlag: Json
        }
        Update: {
          created_at?: string
          mal_id?: string
          underlag?: Json
        }
        Relationships: [
          {
            foreignKeyName: "mal_granskningsunderlag_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: true
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_hallbarhet_bedomning: {
        Row: {
          ai_citat: string | null
          ai_har_hallbarhet: boolean | null
          ai_motivering: string | null
          ai_omrade_id: string | null
          bedomd_at: string | null
          bedomd_av: string | null
          created_at: string
          hallbarhetsomrade_id: string | null
          har_hallbarhet: boolean | null
          mal_id: string
          motivering: string | null
          status: string
          updated_at: string
        }
        Insert: {
          ai_citat?: string | null
          ai_har_hallbarhet?: boolean | null
          ai_motivering?: string | null
          ai_omrade_id?: string | null
          bedomd_at?: string | null
          bedomd_av?: string | null
          created_at?: string
          hallbarhetsomrade_id?: string | null
          har_hallbarhet?: boolean | null
          mal_id: string
          motivering?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ai_citat?: string | null
          ai_har_hallbarhet?: boolean | null
          ai_motivering?: string | null
          ai_omrade_id?: string | null
          bedomd_at?: string | null
          bedomd_av?: string | null
          created_at?: string
          hallbarhetsomrade_id?: string | null
          har_hallbarhet?: boolean | null
          mal_id?: string
          motivering?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_hallbarhet_bedomning_ai_omrade_id_fkey"
            columns: ["ai_omrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_hallbarhet_bedomning_hallbarhetsomrade_id_fkey"
            columns: ["hallbarhetsomrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_hallbarhet_bedomning_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: true
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_historik: {
        Row: {
          created_at: string
          falt: string | null
          fran_varde: string | null
          handelse: string
          id: string
          mal_id: string
          till_varde: string | null
          utford_av: string | null
          utford_av_namn: string | null
        }
        Insert: {
          created_at?: string
          falt?: string | null
          fran_varde?: string | null
          handelse: string
          id?: string
          mal_id: string
          till_varde?: string | null
          utford_av?: string | null
          utford_av_namn?: string | null
        }
        Update: {
          created_at?: string
          falt?: string | null
          fran_varde?: string | null
          handelse?: string
          id?: string
          mal_id?: string
          till_varde?: string | null
          utford_av?: string | null
          utford_av_namn?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mal_historik_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_kommentar: {
        Row: {
          created_at: string
          forfattare_id: string
          forfattare_namn: string | null
          id: string
          mal_id: string
          meddelande: string
          typ: string
        }
        Insert: {
          created_at?: string
          forfattare_id: string
          forfattare_namn?: string | null
          id?: string
          mal_id: string
          meddelande: string
          typ?: string
        }
        Update: {
          created_at?: string
          forfattare_id?: string
          forfattare_namn?: string | null
          id?: string
          mal_id?: string
          meddelande?: string
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_kommentar_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_kommentar_reaktion: {
        Row: {
          created_at: string
          emoji: string
          id: string
          kommentar_id: string
          user_id: string
          user_namn: string | null
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          kommentar_id: string
          user_id: string
          user_namn?: string | null
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          kommentar_id?: string
          user_id?: string
          user_namn?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mal_kommentar_reaktion_kommentar_id_fkey"
            columns: ["kommentar_id"]
            isOneToOne: false
            referencedRelation: "mal_kommentar"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_process: {
        Row: {
          created_at: string
          mal_id: string
          process_id: string
        }
        Insert: {
          created_at?: string
          mal_id: string
          process_id: string
        }
        Update: {
          created_at?: string
          mal_id?: string
          process_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_process_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_process_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "process"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_uppgift: {
        Row: {
          aktivitet_id: string | null
          ansvarig_user_id: string | null
          created_at: string
          deadline: string | null
          id: string
          klar: boolean
          klar_at: string | null
          mal_id: string
          skapad_av: string | null
          sortering: number
          text: string
          updated_at: string
        }
        Insert: {
          aktivitet_id?: string | null
          ansvarig_user_id?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          klar?: boolean
          klar_at?: string | null
          mal_id: string
          skapad_av?: string | null
          sortering?: number
          text: string
          updated_at?: string
        }
        Update: {
          aktivitet_id?: string | null
          ansvarig_user_id?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          klar?: boolean
          klar_at?: string | null
          mal_id?: string
          skapad_av?: string | null
          sortering?: number
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_uppgift_aktivitet_id_fkey"
            columns: ["aktivitet_id"]
            isOneToOne: false
            referencedRelation: "aktivitet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mal_uppgift_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      malhelhet_ai_sparad: {
        Row: {
          ar: number
          resultat: Json
          skapad: string
          sparad_at: string
          sparad_av: string | null
        }
        Insert: {
          ar: number
          resultat: Json
          skapad: string
          sparad_at?: string
          sparad_av?: string | null
        }
        Update: {
          ar?: number
          resultat?: Json
          skapad?: string
          sparad_at?: string
          sparad_av?: string | null
        }
        Relationships: []
      }
      malhelhet_slutsats: {
        Row: {
          ar: number
          text: string
          updated_at: string
          uppdaterad_av: string | null
        }
        Insert: {
          ar: number
          text?: string
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Update: {
          ar?: number
          text?: string
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Relationships: []
      }
      malomrade: {
        Row: {
          ar: number
          beskrivning: string | null
          created_at: string
          farg: string | null
          id: string
          sortering: number
          titel: string
          updated_at: string
        }
        Insert: {
          ar: number
          beskrivning?: string | null
          created_at?: string
          farg?: string | null
          id?: string
          sortering?: number
          titel: string
          updated_at?: string
        }
        Update: {
          ar?: number
          beskrivning?: string | null
          created_at?: string
          farg?: string | null
          id?: string
          sortering?: number
          titel?: string
          updated_at?: string
        }
        Relationships: []
      }
      matt: {
        Row: {
          ansvarig: string | null
          ansvarig_user_id: string | null
          created_at: string
          delmal: Json
          enhet_text: string | null
          frekvens: string
          hallbarhets_kpi_id: string | null
          id: string
          kalla: string | null
          kommentar: string | null
          mal_id: string
          malvarde: number | null
          namn: string
          riktning: string
          sortering: number
          typ: string
          updated_at: string
          utgangsvarde: number | null
        }
        Insert: {
          ansvarig?: string | null
          ansvarig_user_id?: string | null
          created_at?: string
          delmal?: Json
          enhet_text?: string | null
          frekvens?: string
          hallbarhets_kpi_id?: string | null
          id?: string
          kalla?: string | null
          kommentar?: string | null
          mal_id: string
          malvarde?: number | null
          namn: string
          riktning?: string
          sortering?: number
          typ?: string
          updated_at?: string
          utgangsvarde?: number | null
        }
        Update: {
          ansvarig?: string | null
          ansvarig_user_id?: string | null
          created_at?: string
          delmal?: Json
          enhet_text?: string | null
          frekvens?: string
          hallbarhets_kpi_id?: string | null
          id?: string
          kalla?: string | null
          kommentar?: string | null
          mal_id?: string
          malvarde?: number | null
          namn?: string
          riktning?: string
          sortering?: number
          typ?: string
          updated_at?: string
          utgangsvarde?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "matt_hallbarhets_kpi_id_fkey"
            columns: ["hallbarhets_kpi_id"]
            isOneToOne: false
            referencedRelation: "hallbarhets_kpi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matt_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      mattvarde: {
        Row: {
          ar: number
          created_at: string
          id: string
          kommentar: string | null
          matt_id: string
          period: Database["public"]["Enums"]["period_typ"]
          updated_at: string
          varde: number | null
        }
        Insert: {
          ar: number
          created_at?: string
          id?: string
          kommentar?: string | null
          matt_id: string
          period: Database["public"]["Enums"]["period_typ"]
          updated_at?: string
          varde?: number | null
        }
        Update: {
          ar?: number
          created_at?: string
          id?: string
          kommentar?: string | null
          matt_id?: string
          period?: Database["public"]["Enums"]["period_typ"]
          updated_at?: string
          varde?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mattvarde_matt_id_fkey"
            columns: ["matt_id"]
            isOneToOne: false
            referencedRelation: "matt"
            referencedColumns: ["id"]
          },
        ]
      }
      notifikation: {
        Row: {
          created_at: string
          handelse_nyckel: string | null
          id: string
          lank: string | null
          last_at: string | null
          mal_id: string | null
          meddelande: string | null
          titel: string
          typ: string
          user_id: string
        }
        Insert: {
          created_at?: string
          handelse_nyckel?: string | null
          id?: string
          lank?: string | null
          last_at?: string | null
          mal_id?: string | null
          meddelande?: string | null
          titel: string
          typ: string
          user_id: string
        }
        Update: {
          created_at?: string
          handelse_nyckel?: string | null
          id?: string
          lank?: string | null
          last_at?: string | null
          mal_id?: string | null
          meddelande?: string | null
          titel?: string
          typ?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifikation_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      notis_mejl_installning: {
        Row: {
          aktiv: boolean
          id: boolean
          nyckel: string
          url: string
        }
        Insert: {
          aktiv?: boolean
          id?: boolean
          nyckel?: string
          url?: string
        }
        Update: {
          aktiv?: boolean
          id?: boolean
          nyckel?: string
          url?: string
        }
        Relationships: []
      }
      notis_mejl_ko: {
        Row: {
          created_at: string
          felkod: string | null
          forsok: number
          hanterad: boolean
          id: string
          innehall: Json | null
          lank: string | null
          leverans: string
          mal_id: string | null
          meddelande: string | null
          nasta_forsok: string
          notis_id: string
          sammanfattning_id: string | null
          sammanfattningsdag: string | null
          skickad_at: string | null
          status: string
          titel: string
          typ: string
          user_id: string
        }
        Insert: {
          created_at?: string
          felkod?: string | null
          forsok?: number
          hanterad?: boolean
          id?: string
          innehall?: Json | null
          lank?: string | null
          leverans?: string
          mal_id?: string | null
          meddelande?: string | null
          nasta_forsok?: string
          notis_id: string
          sammanfattning_id?: string | null
          sammanfattningsdag?: string | null
          skickad_at?: string | null
          status?: string
          titel: string
          typ: string
          user_id: string
        }
        Update: {
          created_at?: string
          felkod?: string | null
          forsok?: number
          hanterad?: boolean
          id?: string
          innehall?: Json | null
          lank?: string | null
          leverans?: string
          mal_id?: string | null
          meddelande?: string | null
          nasta_forsok?: string
          notis_id?: string
          sammanfattning_id?: string | null
          sammanfattningsdag?: string | null
          skickad_at?: string | null
          status?: string
          titel?: string
          typ?: string
          user_id?: string
        }
        Relationships: []
      }
      notis_personligt_val: {
        Row: {
          mejlval: string
          user_id: string
        }
        Insert: {
          mejlval?: string
          user_id: string
        }
        Update: {
          mejlval?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notis_personligt_val_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisationsenhet: {
        Row: {
          chef: string | null
          created_at: string
          external_id: number | null
          id: string
          namn: string
          niva: number
          parent_id: string | null
          sortering: number
          updated_at: string
          uppdrag: string | null
        }
        Insert: {
          chef?: string | null
          created_at?: string
          external_id?: number | null
          id?: string
          namn: string
          niva: number
          parent_id?: string | null
          sortering?: number
          updated_at?: string
          uppdrag?: string | null
        }
        Update: {
          chef?: string | null
          created_at?: string
          external_id?: number | null
          id?: string
          namn?: string
          niva?: number
          parent_id?: string | null
          sortering?: number
          updated_at?: string
          uppdrag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organisationsenhet_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      period_deadline: {
        Row: {
          ar: number
          beskrivning: string | null
          created_at: string
          deadline: string
          etikett: string | null
          id: string
          oppnar: string | null
          skapad_av: string | null
          typ: Database["public"]["Enums"]["deadline_typ"]
          updated_at: string
        }
        Insert: {
          ar: number
          beskrivning?: string | null
          created_at?: string
          deadline: string
          etikett?: string | null
          id?: string
          oppnar?: string | null
          skapad_av?: string | null
          typ: Database["public"]["Enums"]["deadline_typ"]
          updated_at?: string
        }
        Update: {
          ar?: number
          beskrivning?: string | null
          created_at?: string
          deadline?: string
          etikett?: string | null
          id?: string
          oppnar?: string | null
          skapad_av?: string | null
          typ?: Database["public"]["Enums"]["deadline_typ"]
          updated_at?: string
        }
        Relationships: []
      }
      period_las: {
        Row: {
          ar: number
          last_at: string
          last_av: string | null
          last_av_namn: string | null
          period: Database["public"]["Enums"]["period_typ"]
        }
        Insert: {
          ar: number
          last_at?: string
          last_av?: string | null
          last_av_namn?: string | null
          period: Database["public"]["Enums"]["period_typ"]
        }
        Update: {
          ar?: number
          last_at?: string
          last_av?: string | null
          last_av_namn?: string | null
          period?: Database["public"]["Enums"]["period_typ"]
        }
        Relationships: []
      }
      period_oppning: {
        Row: {
          ar: number
          oppnad_at: string
          oppnad_av: string | null
          oppnad_av_namn: string | null
          period: Database["public"]["Enums"]["period_typ"]
        }
        Insert: {
          ar: number
          oppnad_at?: string
          oppnad_av?: string | null
          oppnad_av_namn?: string | null
          period: Database["public"]["Enums"]["period_typ"]
        }
        Update: {
          ar?: number
          oppnad_at?: string
          oppnad_av?: string | null
          oppnad_av_namn?: string | null
          period?: Database["public"]["Enums"]["period_typ"]
        }
        Relationships: []
      }
      planeringsdeltagare: {
        Row: {
          created_at: string
          id: string
          namn: string
          narvarande: boolean
          roll: string | null
          session_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          namn: string
          narvarande?: boolean
          roll?: string | null
          session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          namn?: string
          narvarande?: boolean
          roll?: string | null
          session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planeringsdeltagare_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "planeringssession"
            referencedColumns: ["id"]
          },
        ]
      }
      planeringsforslag: {
        Row: {
          affarsplansmal_id: string | null
          beslut: Database["public"]["Enums"]["planeringsforslag_beslut"]
          beslutskommentar: string | null
          created_at: string
          forslagsstallare_id: string | null
          forslagsstallare_namn: string | null
          hallbarhet: string | null
          hallbarhet2: string | null
          hallbarhetsomrade_id: string | null
          hallbarhetsomrade2_id: string | null
          hur_vet_vi: string | null
          id: string
          kvalitet_hyresgast: boolean
          kvalitet_kopplat: boolean
          kvalitet_matbart: boolean
          kvalitet_paverkbart: boolean
          kvalitet_tillstand: boolean
          malomrade_id: string | null
          motivering: string | null
          overford_mal_id: string | null
          roster_manuellt: number | null
          session_id: string
          sortering: number
          titel: string
          updated_at: string
          utkast: Json | null
        }
        Insert: {
          affarsplansmal_id?: string | null
          beslut?: Database["public"]["Enums"]["planeringsforslag_beslut"]
          beslutskommentar?: string | null
          created_at?: string
          forslagsstallare_id?: string | null
          forslagsstallare_namn?: string | null
          hallbarhet?: string | null
          hallbarhet2?: string | null
          hallbarhetsomrade_id?: string | null
          hallbarhetsomrade2_id?: string | null
          hur_vet_vi?: string | null
          id?: string
          kvalitet_hyresgast?: boolean
          kvalitet_kopplat?: boolean
          kvalitet_matbart?: boolean
          kvalitet_paverkbart?: boolean
          kvalitet_tillstand?: boolean
          malomrade_id?: string | null
          motivering?: string | null
          overford_mal_id?: string | null
          roster_manuellt?: number | null
          session_id: string
          sortering?: number
          titel: string
          updated_at?: string
          utkast?: Json | null
        }
        Update: {
          affarsplansmal_id?: string | null
          beslut?: Database["public"]["Enums"]["planeringsforslag_beslut"]
          beslutskommentar?: string | null
          created_at?: string
          forslagsstallare_id?: string | null
          forslagsstallare_namn?: string | null
          hallbarhet?: string | null
          hallbarhet2?: string | null
          hallbarhetsomrade_id?: string | null
          hallbarhetsomrade2_id?: string | null
          hur_vet_vi?: string | null
          id?: string
          kvalitet_hyresgast?: boolean
          kvalitet_kopplat?: boolean
          kvalitet_matbart?: boolean
          kvalitet_paverkbart?: boolean
          kvalitet_tillstand?: boolean
          malomrade_id?: string | null
          motivering?: string | null
          overford_mal_id?: string | null
          roster_manuellt?: number | null
          session_id?: string
          sortering?: number
          titel?: string
          updated_at?: string
          utkast?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "planeringsforslag_affarsplansmal_id_fkey"
            columns: ["affarsplansmal_id"]
            isOneToOne: false
            referencedRelation: "affarsplansmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringsforslag_hallbarhetsomrade_id_fkey"
            columns: ["hallbarhetsomrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringsforslag_hallbarhetsomrade2_id_fkey"
            columns: ["hallbarhetsomrade2_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringsforslag_malomrade_id_fkey"
            columns: ["malomrade_id"]
            isOneToOne: false
            referencedRelation: "malomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringsforslag_overford_mal_id_fkey"
            columns: ["overford_mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringsforslag_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "planeringssession"
            referencedColumns: ["id"]
          },
        ]
      }
      planeringsinspel: {
        Row: {
          created_at: string
          id: string
          pastaende_nyckel: string | null
          session_id: string
          text: string
          typ: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          pastaende_nyckel?: string | null
          session_id: string
          text: string
          typ: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          pastaende_nyckel?: string | null
          session_id?: string
          text?: string
          typ?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planeringsinspel_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "planeringssession"
            referencedColumns: ["id"]
          },
        ]
      }
      planeringsrost: {
        Row: {
          created_at: string
          forslag_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          forslag_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          forslag_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planeringsrost_forslag_id_fkey"
            columns: ["forslag_id"]
            isOneToOne: false
            referencedRelation: "planeringsforslag"
            referencedColumns: ["id"]
          },
        ]
      }
      planeringssession: {
        Row: {
          anonyma_forslag: boolean
          ar: number
          created_at: string
          datum: string | null
          delomrade_id: string | null
          deltagare: string | null
          enhet_id: string
          fokusomraden: Json
          gissningar: Json
          hyresgast_analys: Json | null
          hyresgast_fokus: Json
          hyresgast_omrade: string | null
          id: string
          lage: string
          malformuleringsforslag: Json | null
          max_affarsmal: number
          max_antal_mal: number
          nulage_text: string | null
          onskat_lage: string | null
          oppna_fragor: Json
          overford_at: string | null
          overford_av: string | null
          rostning_synlig: boolean
          skapad_av: string | null
          slutar_vi_gora: string | null
          status: Database["public"]["Enums"]["planeringssession_status"]
          titel: string
          updated_at: string
        }
        Insert: {
          anonyma_forslag?: boolean
          ar: number
          created_at?: string
          datum?: string | null
          delomrade_id?: string | null
          deltagare?: string | null
          enhet_id: string
          fokusomraden?: Json
          gissningar?: Json
          hyresgast_analys?: Json | null
          hyresgast_fokus?: Json
          hyresgast_omrade?: string | null
          id?: string
          lage?: string
          malformuleringsforslag?: Json | null
          max_affarsmal?: number
          max_antal_mal?: number
          nulage_text?: string | null
          onskat_lage?: string | null
          oppna_fragor?: Json
          overford_at?: string | null
          overford_av?: string | null
          rostning_synlig?: boolean
          skapad_av?: string | null
          slutar_vi_gora?: string | null
          status?: Database["public"]["Enums"]["planeringssession_status"]
          titel: string
          updated_at?: string
        }
        Update: {
          anonyma_forslag?: boolean
          ar?: number
          created_at?: string
          datum?: string | null
          delomrade_id?: string | null
          deltagare?: string | null
          enhet_id?: string
          fokusomraden?: Json
          gissningar?: Json
          hyresgast_analys?: Json | null
          hyresgast_fokus?: Json
          hyresgast_omrade?: string | null
          id?: string
          lage?: string
          malformuleringsforslag?: Json | null
          max_affarsmal?: number
          max_antal_mal?: number
          nulage_text?: string | null
          onskat_lage?: string | null
          oppna_fragor?: Json
          overford_at?: string | null
          overford_av?: string | null
          rostning_synlig?: boolean
          skapad_av?: string | null
          slutar_vi_gora?: string | null
          status?: Database["public"]["Enums"]["planeringssession_status"]
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planeringssession_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ps_delomrade_enhet_fk"
            columns: ["delomrade_id", "enhet_id"]
            isOneToOne: false
            referencedRelation: "delomrade"
            referencedColumns: ["id", "enhet_id"]
          },
        ]
      }
      planeringstolkning: {
        Row: {
          affarsplansmal_id: string
          created_at: string
          hallbarhet: string[] | null
          id: string
          paverkan: string | null
          session_id: string
          updated_at: string
          vad_behover_forandras: string | null
          vad_gor_vi_redan: string | null
          var_paverkar_vi: string | null
          varfor_inte: string | null
        }
        Insert: {
          affarsplansmal_id: string
          created_at?: string
          hallbarhet?: string[] | null
          id?: string
          paverkan?: string | null
          session_id: string
          updated_at?: string
          vad_behover_forandras?: string | null
          vad_gor_vi_redan?: string | null
          var_paverkar_vi?: string | null
          varfor_inte?: string | null
        }
        Update: {
          affarsplansmal_id?: string
          created_at?: string
          hallbarhet?: string[] | null
          id?: string
          paverkan?: string | null
          session_id?: string
          updated_at?: string
          vad_behover_forandras?: string | null
          vad_gor_vi_redan?: string | null
          var_paverkar_vi?: string | null
          varfor_inte?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planeringstolkning_affarsplansmal_id_fkey"
            columns: ["affarsplansmal_id"]
            isOneToOne: false
            referencedRelation: "affarsplansmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planeringstolkning_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "planeringssession"
            referencedColumns: ["id"]
          },
        ]
      }
      process: {
        Row: {
          created_at: string
          id: string
          kategori: string
          namn: string
          sortering: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          kategori: string
          namn: string
          sortering?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kategori?: string
          namn?: string
          sortering?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          epost: string | null
          id: string
          namn: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          epost?: string | null
          id: string
          namn?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          epost?: string | null
          id?: string
          namn?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rapport_arkiv: {
        Row: {
          ar: number
          created_at: string
          enhet_id: string | null
          enhet_label: string
          file_path: string
          file_size: number | null
          format: string
          id: string
          period: string
          skapad_av: string | null
          skapad_av_namn: string | null
          titel: string
        }
        Insert: {
          ar: number
          created_at?: string
          enhet_id?: string | null
          enhet_label: string
          file_path: string
          file_size?: number | null
          format: string
          id?: string
          period: string
          skapad_av?: string | null
          skapad_av_namn?: string | null
          titel: string
        }
        Update: {
          ar?: number
          created_at?: string
          enhet_id?: string | null
          enhet_label?: string
          file_path?: string
          file_size?: number | null
          format?: string
          id?: string
          period?: string
          skapad_av?: string | null
          skapad_av_namn?: string | null
          titel?: string
        }
        Relationships: [
          {
            foreignKeyName: "rapport_arkiv_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      risk: {
        Row: {
          agare: string | null
          ai_bedomning_motivering: string | null
          ai_konsekvens: number | null
          ai_sannolikhet: number | null
          bedomning_motivering: string | null
          beskrivning: string | null
          created_at: string
          delomrade: string | null
          fran_risk_id: string | null
          hantering_enhet: string | null
          id: string
          ikp_beslutad_at: string | null
          ikp_beslutad_av: string | null
          ikp_beslutsdatum: string | null
          ikp_beslutskalla: string | null
          ikp_foreslagen_at: string | null
          ikp_foreslagen_av: string | null
          ikp_kommentar: string | null
          ikp_ledning_datum: string | null
          ikp_motivering: string | null
          ikp_status: string
          konsekvens: number | null
          konsekvens_beskrivning: string | null
          mal_id: string | null
          orsak: string | null
          plan_id: string
          process_id: string | null
          riskomrade: string | null
          sannolikhet: number | null
          skapad_av: string | null
          status: Database["public"]["Enums"]["risk_status"]
          till_ikp: boolean
          titel: string
          updated_at: string
        }
        Insert: {
          agare?: string | null
          ai_bedomning_motivering?: string | null
          ai_konsekvens?: number | null
          ai_sannolikhet?: number | null
          bedomning_motivering?: string | null
          beskrivning?: string | null
          created_at?: string
          delomrade?: string | null
          fran_risk_id?: string | null
          hantering_enhet?: string | null
          id?: string
          ikp_beslutad_at?: string | null
          ikp_beslutad_av?: string | null
          ikp_beslutsdatum?: string | null
          ikp_beslutskalla?: string | null
          ikp_foreslagen_at?: string | null
          ikp_foreslagen_av?: string | null
          ikp_kommentar?: string | null
          ikp_ledning_datum?: string | null
          ikp_motivering?: string | null
          ikp_status?: string
          konsekvens?: number | null
          konsekvens_beskrivning?: string | null
          mal_id?: string | null
          orsak?: string | null
          plan_id: string
          process_id?: string | null
          riskomrade?: string | null
          sannolikhet?: number | null
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["risk_status"]
          till_ikp?: boolean
          titel: string
          updated_at?: string
        }
        Update: {
          agare?: string | null
          ai_bedomning_motivering?: string | null
          ai_konsekvens?: number | null
          ai_sannolikhet?: number | null
          bedomning_motivering?: string | null
          beskrivning?: string | null
          created_at?: string
          delomrade?: string | null
          fran_risk_id?: string | null
          hantering_enhet?: string | null
          id?: string
          ikp_beslutad_at?: string | null
          ikp_beslutad_av?: string | null
          ikp_beslutsdatum?: string | null
          ikp_beslutskalla?: string | null
          ikp_foreslagen_at?: string | null
          ikp_foreslagen_av?: string | null
          ikp_kommentar?: string | null
          ikp_ledning_datum?: string | null
          ikp_motivering?: string | null
          ikp_status?: string
          konsekvens?: number | null
          konsekvens_beskrivning?: string | null
          mal_id?: string | null
          orsak?: string | null
          plan_id?: string
          process_id?: string | null
          riskomrade?: string | null
          sannolikhet?: number | null
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["risk_status"]
          till_ikp?: boolean
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_fran_risk_id_fkey"
            columns: ["fran_risk_id"]
            isOneToOne: false
            referencedRelation: "risk"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "internkontrollplan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "process"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_atgard: {
        Row: {
          ansvarig: string | null
          beskrivning: string | null
          created_at: string
          deadline: string | null
          id: string
          klar_at: string | null
          klar_kommentar: string | null
          kontrollmoment_id: string | null
          namn: string
          prioritet: number
          risk_id: string
          skapad_av: string | null
          status: Database["public"]["Enums"]["risk_atgard_status"]
          updated_at: string
          ursprung: string
          utforande_id: string | null
        }
        Insert: {
          ansvarig?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          klar_at?: string | null
          klar_kommentar?: string | null
          kontrollmoment_id?: string | null
          namn: string
          prioritet?: number
          risk_id: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["risk_atgard_status"]
          updated_at?: string
          ursprung?: string
          utforande_id?: string | null
        }
        Update: {
          ansvarig?: string | null
          beskrivning?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          klar_at?: string | null
          klar_kommentar?: string | null
          kontrollmoment_id?: string | null
          namn?: string
          prioritet?: number
          risk_id?: string
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["risk_atgard_status"]
          updated_at?: string
          ursprung?: string
          utforande_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "risk_atgard_kontrollmoment_id_fkey"
            columns: ["kontrollmoment_id"]
            isOneToOne: false
            referencedRelation: "kontrollmoment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_atgard_risk_id_fkey"
            columns: ["risk_id"]
            isOneToOne: false
            referencedRelation: "risk"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_atgard_utforande_id_fkey"
            columns: ["utforande_id"]
            isOneToOne: false
            referencedRelation: "kontrollutforande"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_mal: {
        Row: {
          mal_id: string
          risk_id: string
        }
        Insert: {
          mal_id: string
          risk_id: string
        }
        Update: {
          mal_id?: string
          risk_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_mal_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_mal_risk_id_fkey"
            columns: ["risk_id"]
            isOneToOne: false
            referencedRelation: "risk"
            referencedColumns: ["id"]
          },
        ]
      }
      riskinventering: {
        Row: {
          aktiv: boolean
          ar: number
          meddelande: string
          rubrik: string
          sista_dag: string | null
          skicka_at: string | null
          skickad_at: string | null
          updated_at: string
          uppdaterad_av: string | null
        }
        Insert: {
          aktiv?: boolean
          ar: number
          meddelande?: string
          rubrik?: string
          sista_dag?: string | null
          skicka_at?: string | null
          skickad_at?: string | null
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Update: {
          aktiv?: boolean
          ar?: number
          meddelande?: string
          rubrik?: string
          sista_dag?: string | null
          skicka_at?: string | null
          skickad_at?: string | null
          updated_at?: string
          uppdaterad_av?: string | null
        }
        Relationships: []
      }
      riskinventering_paminnelse: {
        Row: {
          antal_mottagare: number
          ar: number
          created_at: string
          enhet_id: string
          id: string
          skickad_av: string | null
        }
        Insert: {
          antal_mottagare: number
          ar: number
          created_at?: string
          enhet_id: string
          id?: string
          skickad_av?: string | null
        }
        Update: {
          antal_mottagare?: number
          ar?: number
          created_at?: string
          enhet_id?: string
          id?: string
          skickad_av?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riskinventering_paminnelse_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
        ]
      }
      styrande_dokument: {
        Row: {
          aktiv: boolean
          beskrivning: string | null
          created_at: string
          dokument_text: string | null
          giltig_from: number | null
          giltig_tom: number | null
          id: string
          namn: string
          sortering: number
          systemdokument_id: string | null
          typ: string | null
          updated_at: string
          utgivare: string
          utkast: boolean
        }
        Insert: {
          aktiv?: boolean
          beskrivning?: string | null
          created_at?: string
          dokument_text?: string | null
          giltig_from?: number | null
          giltig_tom?: number | null
          id?: string
          namn: string
          sortering?: number
          systemdokument_id?: string | null
          typ?: string | null
          updated_at?: string
          utgivare: string
          utkast?: boolean
        }
        Update: {
          aktiv?: boolean
          beskrivning?: string | null
          created_at?: string
          dokument_text?: string | null
          giltig_from?: number | null
          giltig_tom?: number | null
          id?: string
          namn?: string
          sortering?: number
          systemdokument_id?: string | null
          typ?: string | null
          updated_at?: string
          utgivare?: string
          utkast?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "styrande_dokument_systemdokument_id_fkey"
            columns: ["systemdokument_id"]
            isOneToOne: false
            referencedRelation: "systemdokument"
            referencedColumns: ["id"]
          },
        ]
      }
      styrande_krav: {
        Row: {
          citat: string | null
          dokument_id: string
          hallbarhetsomrade_id: string | null
          id: string
          kommentar: string | null
          malar: number | null
          malvarde: string | null
          nyckel: string | null
          sortering: number
          text: string
        }
        Insert: {
          citat?: string | null
          dokument_id: string
          hallbarhetsomrade_id?: string | null
          id?: string
          kommentar?: string | null
          malar?: number | null
          malvarde?: string | null
          nyckel?: string | null
          sortering?: number
          text: string
        }
        Update: {
          citat?: string | null
          dokument_id?: string
          hallbarhetsomrade_id?: string | null
          id?: string
          kommentar?: string | null
          malar?: number | null
          malvarde?: string | null
          nyckel?: string | null
          sortering?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "styrande_krav_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "styrande_dokument"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "styrande_krav_hallbarhetsomrade_id_fkey"
            columns: ["hallbarhetsomrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
        ]
      }
      systemdokument: {
        Row: {
          aktiv: boolean
          ar: number | null
          arkiverad: boolean
          beskrivning: string | null
          created_at: string
          fil_path: string
          filnamn: string
          id: string
          mime: string | null
          nyckel: string
          storlek: number | null
          titel: string
          updated_at: string
          uppladdad_at: string
          uppladdad_av: string | null
          version: number
        }
        Insert: {
          aktiv?: boolean
          ar?: number | null
          arkiverad?: boolean
          beskrivning?: string | null
          created_at?: string
          fil_path: string
          filnamn: string
          id?: string
          mime?: string | null
          nyckel: string
          storlek?: number | null
          titel: string
          updated_at?: string
          uppladdad_at?: string
          uppladdad_av?: string | null
          version?: number
        }
        Update: {
          aktiv?: boolean
          ar?: number | null
          arkiverad?: boolean
          beskrivning?: string | null
          created_at?: string
          fil_path?: string
          filnamn?: string
          id?: string
          mime?: string | null
          nyckel?: string
          storlek?: number | null
          titel?: string
          updated_at?: string
          uppladdad_at?: string
          uppladdad_av?: string | null
          version?: number
        }
        Relationships: []
      }
      uppfoljning: {
        Row: {
          ar: number
          created_at: string
          id: string
          klarmarkerad_at: string | null
          klarmarkerad_av: string | null
          kommentar: string | null
          mal_id: string
          period: Database["public"]["Enums"]["period_typ"]
          skapad_av: string | null
          status: Database["public"]["Enums"]["trafikljus"]
          updated_at: string
        }
        Insert: {
          ar: number
          created_at?: string
          id?: string
          klarmarkerad_at?: string | null
          klarmarkerad_av?: string | null
          kommentar?: string | null
          mal_id: string
          period: Database["public"]["Enums"]["period_typ"]
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["trafikljus"]
          updated_at?: string
        }
        Update: {
          ar?: number
          created_at?: string
          id?: string
          klarmarkerad_at?: string | null
          klarmarkerad_av?: string | null
          kommentar?: string | null
          mal_id?: string
          period?: Database["public"]["Enums"]["period_typ"]
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["trafikljus"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uppfoljning_mal_id_fkey"
            columns: ["mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verksamhetsar: {
        Row: {
          anteckning: string | null
          ar: number
          created_at: string
          oppnad_at: string | null
          oppnad_av: string | null
          stangd_at: string | null
          stangd_av: string | null
          status: Database["public"]["Enums"]["verksamhetsar_status"]
          updated_at: string
        }
        Insert: {
          anteckning?: string | null
          ar: number
          created_at?: string
          oppnad_at?: string | null
          oppnad_av?: string | null
          stangd_at?: string | null
          stangd_av?: string | null
          status?: Database["public"]["Enums"]["verksamhetsar_status"]
          updated_at?: string
        }
        Update: {
          anteckning?: string | null
          ar?: number
          created_at?: string
          oppnad_at?: string | null
          oppnad_av?: string | null
          stangd_at?: string | null
          stangd_av?: string | null
          status?: Database["public"]["Enums"]["verksamhetsar_status"]
          updated_at?: string
        }
        Relationships: []
      }
      verksamhetsmal: {
        Row: {
          affarsplansmal_id: string | null
          agare: string | null
          ar: number
          ar_overgripande: boolean
          avslutad_at: string | null
          avslutad_av: string | null
          avslutad_kommentar: string | null
          avslutad_utfall: string | null
          avvisad_kommentar: string | null
          beror_malomrade_ids: string[]
          beskrivning: string | null
          created_at: string
          delomrade_id: string | null
          enhet_id: string
          fordelat_fran_mal_id: string | null
          foregaende_mal_id: string | null
          granskad_at: string | null
          granskad_av: string | null
          hallbarhet_besvarad: boolean
          hallbarhet_bidrag: string | null
          hallbarhet_bidrag2: string | null
          hallbarhetsomrade_id: string | null
          hallbarhetsomrade2_id: string | null
          har_hallbarhet: boolean
          id: string
          inskickad_at: string | null
          skapad_av: string | null
          status: Database["public"]["Enums"]["mal_status"]
          titel: string
          updated_at: string
        }
        Insert: {
          affarsplansmal_id?: string | null
          agare?: string | null
          ar: number
          ar_overgripande?: boolean
          avslutad_at?: string | null
          avslutad_av?: string | null
          avslutad_kommentar?: string | null
          avslutad_utfall?: string | null
          avvisad_kommentar?: string | null
          beror_malomrade_ids?: string[]
          beskrivning?: string | null
          created_at?: string
          delomrade_id?: string | null
          enhet_id: string
          fordelat_fran_mal_id?: string | null
          foregaende_mal_id?: string | null
          granskad_at?: string | null
          granskad_av?: string | null
          hallbarhet_besvarad?: boolean
          hallbarhet_bidrag?: string | null
          hallbarhet_bidrag2?: string | null
          hallbarhetsomrade_id?: string | null
          hallbarhetsomrade2_id?: string | null
          har_hallbarhet?: boolean
          id?: string
          inskickad_at?: string | null
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["mal_status"]
          titel: string
          updated_at?: string
        }
        Update: {
          affarsplansmal_id?: string | null
          agare?: string | null
          ar?: number
          ar_overgripande?: boolean
          avslutad_at?: string | null
          avslutad_av?: string | null
          avslutad_kommentar?: string | null
          avslutad_utfall?: string | null
          avvisad_kommentar?: string | null
          beror_malomrade_ids?: string[]
          beskrivning?: string | null
          created_at?: string
          delomrade_id?: string | null
          enhet_id?: string
          fordelat_fran_mal_id?: string | null
          foregaende_mal_id?: string | null
          granskad_at?: string | null
          granskad_av?: string | null
          hallbarhet_besvarad?: boolean
          hallbarhet_bidrag?: string | null
          hallbarhet_bidrag2?: string | null
          hallbarhetsomrade_id?: string | null
          hallbarhetsomrade2_id?: string | null
          har_hallbarhet?: boolean
          id?: string
          inskickad_at?: string | null
          skapad_av?: string | null
          status?: Database["public"]["Enums"]["mal_status"]
          titel?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verksamhetsmal_affarsplansmal_id_fkey"
            columns: ["affarsplansmal_id"]
            isOneToOne: false
            referencedRelation: "affarsplansmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verksamhetsmal_enhet_id_fkey"
            columns: ["enhet_id"]
            isOneToOne: false
            referencedRelation: "organisationsenhet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verksamhetsmal_fordelat_fran_mal_id_fkey"
            columns: ["fordelat_fran_mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verksamhetsmal_foregaende_mal_id_fkey"
            columns: ["foregaende_mal_id"]
            isOneToOne: false
            referencedRelation: "verksamhetsmal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verksamhetsmal_hallbarhetsomrade_id_fkey"
            columns: ["hallbarhetsomrade_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verksamhetsmal_hallbarhetsomrade2_id_fkey"
            columns: ["hallbarhetsomrade2_id"]
            isOneToOne: false
            referencedRelation: "hallbarhetsomrade"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vm_delomrade_enhet_fk"
            columns: ["delomrade_id", "enhet_id"]
            isOneToOne: false
            referencedRelation: "delomrade"
            referencedColumns: ["id", "enhet_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _ri_mottagare: { Args: { _enhet: string }; Returns: string[] }
      _ri_skicka: {
        Args: { _ar: number; _av: string; _enhet: string }
        Returns: number
      }
      admin_andra_profilnamn: {
        Args: { _namn: string; _user_id: string }
        Returns: undefined
      }
      ar_ar_last: { Args: { _ar: number; _user_id: string }; Returns: boolean }
      ar_enhetschef: {
        Args: { _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      ar_hallbarhetsansvarig: { Args: { _user_id: string }; Returns: boolean }
      board_enhet: { Args: { _board_id: string }; Returns: string }
      enheter_utan_inskick: {
        Args: { _ar: number }
        Returns: {
          antal_utkast: number
          chefer: string
          enhet_id: string
          namn: string
          senast_paminnad: string
        }[]
      }
      fordela_overgripande_mal: {
        Args: { _enhet_ids: string[]; _mal_id: string }
        Returns: Json
      }
      has_enhet_access: {
        Args: { _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      has_enhet_roll: {
        Args: { _enhet_id: string; _min_roll: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ik_har_tillgang: { Args: never; Returns: boolean }
      ik_kan_se_enhet: {
        Args: { _enhet: string; _u: string }
        Returns: boolean
      }
      ik_kan_se_km: { Args: { _km: string; _u: string }; Returns: boolean }
      ik_kan_se_plan: { Args: { _plan: string; _u: string }; Returns: boolean }
      ik_kan_se_risk: { Args: { _risk: string; _u: string }; Returns: boolean }
      ik_ser_allt: { Args: { _u: string }; Returns: boolean }
      ikp_hantera_risk: {
        Args: {
          _kommentar: string
          _ledning_datum: string
          _risk_id: string
          _status: string
        }
        Returns: undefined
      }
      ikp_registrera_hantering: {
        Args: {
          _beslutsdatum: string
          _beslutskalla: string
          _kommentar: string
          _ledning_datum: string
          _risk_id: string
          _status: string
        }
        Returns: undefined
      }
      is_granskare: { Args: { _user_id: string }; Returns: boolean }
      kan_bereda_ikp: { Args: { _user_id: string }; Returns: boolean }
      kan_internkontroll: {
        Args: { _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      kan_redigera_ett_mal: {
        Args: { _mal_id: string; _user_id: string }
        Returns: boolean
      }
      kan_redigera_mal: {
        Args: { _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      kan_redigera_mal_i: {
        Args: { _delomrade_id: string; _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      kan_se_board: {
        Args: { _board_id: string; _user_id: string }
        Returns: boolean
      }
      kan_se_enhet: {
        Args: { _enhet_id: string; _user_id: string }
        Returns: boolean
      }
      kan_se_kolumn: {
        Args: { _kolumn_id: string; _user_id: string }
        Returns: boolean
      }
      kan_se_kort: {
        Args: { _kort_id: string; _user_id: string }
        Returns: boolean
      }
      kan_skriva_hallbarhetsvarden: {
        Args: { _user_id: string }
        Returns: boolean
      }
      klarmarkera_min_aktivitet: {
        Args: { _aktivitet_id: string; _klar: boolean }
        Returns: undefined
      }
      km_enhet: { Args: { _km_id: string }; Returns: string }
      kolumn_enhet: { Args: { _kolumn_id: string }; Returns: string }
      mal_enhet: { Args: { _mal_id: string }; Returns: string }
      mal_senaste_aterkoppling: { Args: { _mal_id: string }; Returns: string }
      malverkstad_decimaltal: { Args: { _v: string }; Returns: number }
      mapp_uuid: { Args: { _t: string }; Returns: string }
      matt_perioder: {
        Args: { _frekvens: string }
        Returns: Database["public"]["Enums"]["period_typ"][]
      }
      notis_ar_malsvar: { Args: { _typ: string }; Returns: boolean }
      notis_granskning_aktuell: {
        Args: { _lank: string; _mal: string; _typ: string }
        Returns: boolean
      }
      notis_leveransval: {
        Args: { _titel?: string; _typ: string; _val: string }
        Returns: string
      }
      notis_malgranskare: {
        Args: { _avsandare: string; _mal_id: string }
        Returns: string[]
      }
      notis_mejl_claim: {
        Args: never
        Returns: {
          created_at: string
          felkod: string | null
          forsok: number
          hanterad: boolean
          id: string
          innehall: Json | null
          lank: string | null
          leverans: string
          mal_id: string | null
          meddelande: string | null
          nasta_forsok: string
          notis_id: string
          sammanfattning_id: string | null
          sammanfattningsdag: string | null
          skickad_at: string | null
          status: string
          titel: string
          typ: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notis_mejl_ko"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      notis_mejl_klar: {
        Args: { _fel?: string; _id: string; _ok: boolean }
        Returns: undefined
      }
      notis_mejl_retry_schema: { Args: never; Returns: undefined }
      notis_mejl_vack: { Args: never; Returns: undefined }
      notis_mottagare_giltig: {
        Args: { _typ: string; _u: string }
        Returns: boolean
      }
      notis_raderat_mottagare: {
        Args: { _rad: Json; _tabell: string }
        Returns: string
      }
      notis_valj_malgranskare: {
        Args: {
          _alla: string[]
          _avsandare: string
          _enhet: string
          _mal: string
        }
        Returns: string[]
      }
      overfor_planeringssession: {
        Args: { _session_id: string }
        Returns: Json
      }
      paminn_enhet_skicka_in: {
        Args: { _ar: number; _enhet_id: string }
        Returns: number
      }
      paminn_enhetsinlamning: {
        Args: { _ar: number; _enhet: string; _period: string }
        Returns: number
      }
      period_oppen: {
        Args: {
          _ar: number
          _period: Database["public"]["Enums"]["period_typ"]
        }
        Returns: boolean
      }
      ri_far_hantera: { Args: { _u: string }; Returns: boolean }
      riskinventering_kor_schemalagt: { Args: never; Returns: undefined }
      riskinventering_lage: {
        Args: { _ar: number }
        Returns: {
          antal_mottagare: number
          antal_risker: number
          enhet_id: string
          enhet_namn: string
          mottagare_namn: string[]
          senast_paminnd: string
        }[]
      }
      riskinventering_paminn: {
        Args: { _ar: number; _enhet: string }
        Returns: number
      }
      riskinventering_provskicka: { Args: { _ar: number }; Returns: undefined }
      roll_namn: { Args: { _r: string }; Returns: string }
      sakerstall_do_kolumner: {
        Args: { _board_id: string }
        Returns: undefined
      }
      sakerstall_team_board: {
        Args: { _agare: string; _enhet_id: string }
        Returns: string
      }
      satt_enhet_uppdrag: {
        Args: { _enhet_id: string; _uppdrag: string }
        Returns: undefined
      }
      satt_risk_mal: {
        Args: { _mal_ids: string[]; _risk_id: string }
        Returns: undefined
      }
      satt_systemroll_loggad: {
        Args: {
          _enabled: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      ser_hela_org: { Args: { _user_id: string }; Returns: boolean }
      skapa_deadline_paminnelser: { Args: never; Returns: undefined }
      skapa_nyckeltal_paminnelser: { Args: never; Returns: undefined }
      skapa_personliga_deadline_paminnelser: { Args: never; Returns: undefined }
      skicka_enhetsaterkoppling: {
        Args: { _ar: number; _enhet: string; _version: string }
        Returns: undefined
      }
      spara_enhetsbedomning: {
        Args: {
          _anteckning: string
          _ar: number
          _enhet: string
          _perspektiv: Json
          _samordnare?: string
          _status: string
          _utkast: string
          _version?: string
        }
        Returns: undefined
      }
      spara_enhetsgranskning: {
        Args: {
          _anteckning: string
          _ar: number
          _enhet: string
          _samordnare?: string
          _status: string
          _utkast: string
          _version?: string
        }
        Returns: undefined
      }
      synka_kort_for_nycklar: {
        Args: { _klar: boolean; _nycklar: string[] }
        Returns: undefined
      }
      synka_team_kort_for_aktivitet: {
        Args: { _aktivitet_id: string }
        Returns: undefined
      }
    }
    Enums: {
      aktivitet_status: "ej_pabörjad" | "pagaende" | "klar" | "pausad"
      app_role:
        | "admin"
        | "controller"
        | "ledning"
        | "internkontroll_ansvarig"
        | "hallbarhet_ansvarig"
      deadline_typ:
        | "budget"
        | "prognos_t1"
        | "prognos_t2"
        | "prognos_t3"
        | "bokslut"
        | "intern_kontroll"
      internkontrollplan_status: "utkast" | "beslutad" | "aktiv" | "avslutad"
      kontrollmoment_frekvens:
        | "lopande"
        | "manadsvis"
        | "kvartalsvis"
        | "halvar"
        | "arsvis"
        | "engang"
      kontrollmoment_status: "aktiv" | "pausad" | "avslutad"
      mal_status: "utkast" | "inskickad" | "godkand" | "avvisad"
      period_typ: "Budget" | "T1" | "T2" | "T3" | "Bokslut" | "Helar"
      planeringsforslag_beslut:
        | "oprovat"
        | "beslutad"
        | "parkerad"
        | "forkastad"
      planeringssession_status:
        | "forbereds"
        | "pagaende"
        | "avslutad"
        | "overford"
      risk_atgard_status: "planerad" | "pagaende" | "klar" | "avbruten"
      risk_status: "identifierad" | "varderad" | "plan" | "aktiv" | "avslutad"
      trafikljus: "gron" | "gul" | "rod" | "ingen"
      verksamhetsar_status: "planering" | "aktiv" | "stangt"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      aktivitet_status: ["ej_pabörjad", "pagaende", "klar", "pausad"],
      app_role: [
        "admin",
        "controller",
        "ledning",
        "internkontroll_ansvarig",
        "hallbarhet_ansvarig",
      ],
      deadline_typ: [
        "budget",
        "prognos_t1",
        "prognos_t2",
        "prognos_t3",
        "bokslut",
        "intern_kontroll",
      ],
      internkontrollplan_status: ["utkast", "beslutad", "aktiv", "avslutad"],
      kontrollmoment_frekvens: [
        "lopande",
        "manadsvis",
        "kvartalsvis",
        "halvar",
        "arsvis",
        "engang",
      ],
      kontrollmoment_status: ["aktiv", "pausad", "avslutad"],
      mal_status: ["utkast", "inskickad", "godkand", "avvisad"],
      period_typ: ["Budget", "T1", "T2", "T3", "Bokslut", "Helar"],
      planeringsforslag_beslut: [
        "oprovat",
        "beslutad",
        "parkerad",
        "forkastad",
      ],
      planeringssession_status: [
        "forbereds",
        "pagaende",
        "avslutad",
        "overford",
      ],
      risk_atgard_status: ["planerad", "pagaende", "klar", "avbruten"],
      risk_status: ["identifierad", "varderad", "plan", "aktiv", "avslutad"],
      trafikljus: ["gron", "gul", "rod", "ingen"],
      verksamhetsar_status: ["planering", "aktiv", "stangt"],
    },
  },
} as const
