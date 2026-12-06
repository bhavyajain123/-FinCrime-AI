import type {RequestHandler} from "express";
import{
    analyzeTransaction as analyzeTransactionService,
    getFraudAssessments as getFraudAssessmentsService,
    getAssessmentByTransaction as getAssessmentByTransactionService,
    getDetectionRules as getDetectionRulesService,
}from "./fraud.service.js";

export const analyzeTransaction:RequestHandler =async(req,res)=>{
    const transactionId= req.params.transactionId;

    if(typeof transactionId!== "string"){
        res.status(400).json({
            success:false,
            message:"invalid transaction id"
        });
        return;
    }
    const assessment= await analyzeTransactionService(transactionId);

    res.status(200).json({
        success:true,
        message:"transaction risk assessment completed",
        data:assessment
    });
};

export const getFraudAssessments: RequestHandler = async (req, res) => {
    const result = await getFraudAssessmentsService({
        riskLevel: req.query.riskLevel,
        page: req.query.page,
        limit: req.query.limit
    });

    res.status(200).json({
        success: true,
        message: "Fraud assessments fetched successfully",
        data: result
    });
};
export const getAssessmentByTransaction: RequestHandler= async(req, res)=>{
    const transactionId= req.params.transactionId;

    if(typeof transactionId !== "string"){
        res.status(400).json({
            success:false,
            message:"invalid transaction id"
        });
        return ;
    }
const assessment = await getAssessmentByTransactionService(
    transactionId
);

    res.status(200).json({
        success:true,
        message:"fraud assessment fetched successfully",
        data:assessment
    });
};

export const getDetectionRules: RequestHandler = async (_req, res) => {
  const rules = getDetectionRulesService();

  res.status(200).json({
    success: true,
    message: "Detection rules fetched successfully",
    data: rules,
  });
};