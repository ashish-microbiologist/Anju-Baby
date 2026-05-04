/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ConnectionState = 
  | 'disconnected' 
  | 'connecting' 
  | 'connected'
  | 'listening' 
  | 'speaking' 
  | 'processing';

export interface ToolCall {
  name: string;
  args: any;
  id: string;
}

export interface ToolResponse {
  id: string;
  response: any;
}

export interface AudioData {
  data: string; // base64
  mimeType: string;
}
