// Auto-generated from SoundData.json by sharedata/tools/excel-exporter.
export interface ISoundData {
  id: number;
  group_id: number;
  group_key?: string;
  res_path: string;
  sound_type: string;
  is_loop?: boolean;
  volume?: number;
  random_pitch?: number;
  duration?: number;
  play_rate?: number;
  priority?: number;
}

export interface ISoundDataIndex {
  sound_group: Record<number, number[]>;
}
