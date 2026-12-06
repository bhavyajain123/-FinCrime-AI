import {Request,Response,NextFunction} from "express";
import { getEntityGraph } from "./graph.service.js";
import {graphParamsSchema,graphQuerySchema,} from "./graph.validation.js";

export const getGraph= async(
    req:Request,
    res:Response,
    next:NextFunction
)=>{
    try{
        const params= graphParamsSchema.safeParse(req.params);
        if(!params.success){
            res.status(400).json({
                success:false,
                message:"invaliud graph parameters",
                errors:params.error.flatten(),
            });
            return;
        }
        const query= graphQuerySchema.safeParse(req.query);

        if(!query.success){
            res.status(400).json({
                success:false,
                message:"invalid graph query",
                errors:query.error.flatten(),
            });
            return;
        }
        const graph= await getEntityGraph(
             params.data.entityType,
            params.data.entityId,
            query.data.depth
        );
         if (graph.nodes.length === 0) {
      res.status(404).json({
        success: false,
        message: "Entity not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: graph,
    });
  } catch (error) {
    next(error);
  }
};
    