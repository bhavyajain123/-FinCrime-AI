import type {Risk} from '../types/domain';export const riskFromScore=(n:number):Risk=>n>=90?'Critical':n>=70?'High':n>=40?'Medium':'Low';
