import pandas as pd


def create_graph_features(
        df:pd.DataFrame
)-> pd.DataFrame:
    df=df.copy()

    if"sender_account" not in df.columns:
        return df


    if"reciever_amount" not in df.columns:
        return df


    outgoing_count=(
                df.groupby("sender_account")["receiver_account"]
                .transform("count")
            )

    incoming_count=(
                df.groupby("receiver_account")["sender_account"]
                .transform("count")
            )

    df["sender_transfer_count"]=outgoing_count
    
    df["receiver_transfer_count"]=incoming_count

    return df
