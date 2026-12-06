import type {Entity} from '../../types/domain';export const highestRisk=(rows:Entity[])=>[...rows].sort((a,b)=>b.score-a.score);
